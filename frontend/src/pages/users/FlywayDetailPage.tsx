import { Button } from '@/shared/ui/Button'
import { BackLink } from '@/shared/ui/BackLink'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { AdminOnly } from './AdminOnly'
import { getFlywayMigration, type MigrationDetail } from './api'
import { highlightSql, type SqlLine, type SqlTokenKind } from './sqlHighlight'
import styles from './FlywayDetailPage.module.css'

const MAX_HIGHLIGHT_LENGTH = 128 * 1024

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
  const [loaded, setLoaded] = useState<{ id: string; migration: MigrationDetail }>()
  const [missingId, setMissingId] = useState<string>()
  const [loadFailure, setLoadFailure] = useState<{ id: string; error: ErrorDescription }>()
  const [copiedId, setCopiedId] = useState<string>()
  const [copyError, setCopyError] = useState<ErrorDescription>()
  const detail = loaded?.id === id ? loaded.migration : undefined
  const error = loadFailure?.id === id ? loadFailure.error : undefined
  const missing = missingId === id
  useErrorNotification('flyway-detail', error)
  useErrorNotification('flyway-copy', copyError)
  const largeSql = (detail?.sql?.length ?? 0) > MAX_HIGHLIGHT_LENGTH
  const sqlLines = useMemo<SqlLine[]>(() => {
    if (!detail?.sql) return []
    if (!largeSql) return highlightSql(detail.sql)
    return detail.sql
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => (line ? [{ text: line }] : []))
  }, [detail, largeSql])
  useEffect(() => {
    const controller = new AbortController()
    getFlywayMigration(id, controller.signal)
      .then((migration) => {
        if (!controller.signal.aborted) setLoaded({ id, migration })
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        if (reason instanceof ApiError && reason.status === 404) setMissingId(id)
        else setLoadFailure({ id, error: describeError(reason) })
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
        <div className={styles.page}>
          <header className={styles.heading}>
            <div className={styles.identity}>
              <p className={styles.eyebrow}>Flyway · {t(($) => $.migrationDetail)}</p>
              <div className={styles.titleRow}>
                <span className={styles.version}>
                  <span className={styles.versionFigure}>
                    {detail.version ? 'V' + detail.version : '—'}
                  </span>
                </span>
                <h1 id="migration-detail-title">{detail.description}</h1>
              </div>
              <p className={styles.script}>{detail.script}</p>
            </div>
            <div className={styles.status}>
              <span className={styles.statusLabel}>{t(($) => $.status)}</span>
              <span className={styles.state} data-state={detail.state}>
                {detail.state}
              </span>
            </div>
          </header>
          <div className={styles.layout}>
            <aside className={styles.facts} aria-labelledby="migration-facts-title">
              <h2 id="migration-facts-title">{t(($) => $.executionInfo)}</h2>
              <dl>
                <div>
                  <dt>{t(($) => $.installedOn)}</dt>
                  <dd>{detail.installedOn ? formatDate(detail.installedOn, getLocale()) : '—'}</dd>
                </div>
                <div>
                  <dt>{t(($) => $.duration)}</dt>
                  <dd>
                    {detail.executionTimeMs === null ? (
                      '—'
                    ) : (
                      <span className={styles.duration}>
                        <span className={styles.durationFigure}>{detail.executionTimeMs}</span>
                        <span className={styles.unit}>MS</span>
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t(($) => $.installedBy)}</dt>
                  <dd>{detail.installedBy || '—'}</dd>
                </div>
                <div>
                  <dt>{t(($) => $.checksum)}</dt>
                  <dd>{detail.checksum ?? '—'}</dd>
                </div>
              </dl>
            </aside>
            <section className={styles.codePanel} aria-labelledby="migration-sql-title">
              <div className={styles.codeHeader}>
                <h2 id="migration-sql-title">{t(($) => $.bundledSql)}</h2>
                {detail.sql !== null && (
                  <Button className={styles.copyButton} motion="rise" onClick={copySql}>
                    {copiedId === detail.id ? t(($) => $.copied) : t(($) => $.copySql)}
                  </Button>
                )}
              </div>
              {detail.sql === null ? (
                <p className={styles.note}>{t(($) => $.missingSql)}</p>
              ) : (
                <div className={styles.editor}>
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
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  )
}
