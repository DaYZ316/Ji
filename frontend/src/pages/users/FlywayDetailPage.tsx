import { Button } from '@/shared/ui/Button'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { BackLink } from '@/shared/ui/BackLink'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { AdminOnly } from './AdminOnly'
import { cachedFlywayMigration, getFlywaySnapshot, type Migration } from './api'
import { highlightSql, type SqlTokenKind } from './sqlHighlight'
import styles from './FlywayDetailPage.module.css'

const SYNTAX_CLASS: Record<SqlTokenKind, string> = {
  keyword: styles.syntaxKeyword,
  type: styles.syntaxType,
  function: styles.syntaxFunction,
  string: styles.syntaxString,
  number: styles.syntaxNumber,
  comment: styles.syntaxComment,
  operator: styles.syntaxOperator,
}

export function FlywayDetailPage() {
  const { t } = useTranslation('exercises')
  return (
    <Shell wide>
      <AdminOnly title={t(($) => $.migrations)}>
        <FlywayDetail />
      </AdminOnly>
    </Shell>
  )
}

function FlywayDetail() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { t } = useTranslation('exercises')
  const routeState = location.state as { from?: string } | null
  const from =
    typeof routeState?.from === 'string' && /^\/admin\/flyway(?:\?|$)/.test(routeState.from)
      ? routeState.from
      : '/admin/flyway'
  const [loaded, setLoaded] = useState<{ id: string; migration: Migration }>()
  const [missingId, setMissingId] = useState<string>()
  const [loadFailure, setLoadFailure] = useState<{ id: string; error: ErrorDescription }>()
  const [tab, setTab] = useState('sql')
  const [copiedId, setCopiedId] = useState<string>()
  const [copyError, setCopyError] = useState<ErrorDescription>()
  const cached = cachedFlywayMigration(id)
  const detail = loaded?.id === id ? loaded.migration : cached
  const error = loadFailure?.id === id ? loadFailure.error : undefined
  const missing = missingId === id
  useErrorNotification('flyway-detail', error)
  useErrorNotification('flyway-copy', copyError)
  const sqlLines = useMemo(() => (detail?.sql ? highlightSql(detail.sql) : []), [detail])
  useEffect(() => {
    if (cachedFlywayMigration(id)) return
    const controller = new AbortController()
    getFlywaySnapshot(controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted) return
        const found = snapshot.migrations.find((row) => row.id === id)
        if (found) setLoaded({ id, migration: found })
        else setMissingId(id)
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setLoadFailure({ id, error: describeError(reason) })
      })
    return () => controller.abort()
  }, [id])
  function copySql() {
    if (!detail) return
    const current = detail.id
    void navigator.clipboard
      .writeText(detail.sql || '')
      .then(() => setCopiedId(current))
      .catch((failure: unknown) => setCopyError(describeError(failure)))
  }
  const loading = !detail && !error && !missing
  return (
    <>
      <AdminNavigation />
      <BackLink className={styles.back} to={from} label={t(($) => $.backToMigrations)} />
      {loading ? (
        <ContentSkeleton label={t(($) => $.migrationLoading)} />
      ) : !detail ? (
        <p className={styles.empty}>
          {error ? t(($) => $.migrationUnavailable) : t(($) => $.migrationNotFound)}
        </p>
      ) : (
        <>
          <header className={styles.heading}>
            <p className={styles.eyebrow}>Flyway · {t(($) => $.migrationDetail)}</p>
            <h1 id="migration-detail-title">
              <span className={styles.version}>{detail.version || '—'}</span>
              {detail.description}
            </h1>
            <p className={styles.script}>{detail.script}</p>
          </header>
          <section className={styles.panel} aria-labelledby="migration-detail-title">
            <SegmentedControl
              label={t(($) => $.migrationDetail)}
              value={tab}
              options={[
                { value: 'sql', label: 'SQL' },
                { value: 'info', label: t(($) => $.executionInfo) },
              ]}
              onChange={setTab}
            />
            {tab === 'info' ? (
              <dl className={styles.execution}>
                {[
                  [t(($) => $.version), detail.version],
                  [t(($) => $.status), detail.state],
                  [t(($) => $.script), detail.script],
                  [
                    t(($) => $.installedOn),
                    detail.installedOn ? formatDate(detail.installedOn, getLocale()) : null,
                  ],
                  [t(($) => $.installedBy), detail.installedBy],
                  [
                    t(($) => $.duration),
                    detail.executionTimeMs === null ? null : detail.executionTimeMs + ' ms',
                  ],
                  [t(($) => $.checksum), detail.checksum],
                ].map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className={styles.editor}>
                <div className={styles.sqlHeading}>
                  <p>{t(($) => $.bundledSql)}</p>
                  {detail.sql !== null && (
                    <Button className={styles.copyButton} onClick={copySql}>
                      {copiedId === detail.id ? t(($) => $.copied) : t(($) => $.copySql)}
                    </Button>
                  )}
                </div>
                {detail.sql === null ? (
                  <p className={styles.note}>{t(($) => $.missingSql)}</p>
                ) : (
                  <pre
                    className={styles.sql}
                    tabIndex={0}
                    role="region"
                    aria-label={t(($) => $.bundledSql)}
                  >
                    <code>
                      {sqlLines.map((line, lineIndex) => (
                        <span className={styles.sqlLine} key={lineIndex}>
                          <i aria-hidden="true">{lineIndex + 1}</i>
                          {line.map((token, tokenIndex) =>
                            token.kind ? (
                              <span className={SYNTAX_CLASS[token.kind]} key={tokenIndex}>
                                {token.text}
                              </span>
                            ) : (
                              token.text
                            ),
                          )}
                          {'\n'}
                        </span>
                      ))}
                    </code>
                  </pre>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
