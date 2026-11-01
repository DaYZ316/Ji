import { SearchSelect } from '@/shared/ui/SearchSelect'
import { FloatingField } from '@/shared/ui/FloatingField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { requestJson, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { AdminOnly } from './AdminOnly'
import styles from './FlywayPage.module.css'

export type Migration = {
  id: string
  version: string | null
  description: string
  script: string
  state: string
  installedOn: string | null
  installedBy: string | null
  executionTimeMs: number | null
  checksum: number | null
  sql: string | null
}
export type FlywaySnapshot = {
  schema: string
  currentVersion: string | null
  pendingCount: number
  validation: 'VALID' | 'INVALID' | 'UNKNOWN'
  checkedAt: string
  migrations: Migration[]
}

export function FlywayPage() {
  const { t } = useTranslation('exercises')
  return (
    <Shell wide>
      <AdminOnly title={t(($) => $.migrations)}>
        <Browser />
      </AdminOnly>
    </Shell>
  )
}
function Browser() {
  const { t } = useTranslation('exercises')
  const [snapshot, setSnapshot] = useState<FlywaySnapshot>()
  const [error, setError] = useState<ErrorDescription>()
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const [requestedPage, setPage] = useState(0)
  const [selected, setSelected] = useState<string>()
  const [tab, setTab] = useState('info')
  useErrorNotification('flyway-read', error)
  useEffect(() => {
    const controller = new AbortController()
    requestJson<FlywaySnapshot>('/api/v1/admin/flyway', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setSnapshot(data)
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(describeError(failure))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [refresh])
  const rows =
    snapshot?.migrations.filter(
      (row) =>
        (!state || row.state === state) &&
        (row.version + ' ' + row.description + ' ' + row.script)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ) || []
  const detail = snapshot?.migrations.find((row) => row.id === selected)
  const totalPages = Math.ceil(rows.length / 10)
  const page = Math.min(requestedPage, Math.max(0, totalPages - 1))
  const pageRows = rows.slice(page * 10, (page + 1) * 10)
  return (
    <>
      <AdminNavigation />
      <div className={styles.heading}>
        <h1>Flyway · {t(($) => $.migrations)}</h1>
        <button
          className={styles.quietButton}
          disabled={loading}
          aria-busy={loading}
          onClick={() => {
            setLoading(true)
            setPage(0)
            setError(undefined)
            setRefresh((value) => value + 1)
          }}
        >
          {t(($) => $.refresh)}
        </button>
      </div>
      <dl className={styles.overview} data-validation={snapshot?.validation}>
        {[
          [t(($) => $.schema), snapshot?.schema],
          [t(($) => $.currentVersion), snapshot ? snapshot.currentVersion || '—' : undefined],
          [t(($) => $.pending), snapshot?.pendingCount],
          [
            t(($) => $.validation),
            snapshot ? t(($) => $.validationStates[snapshot.validation]) : undefined,
          ],
          [
            t(($) => $.checkedAt),
            snapshot ? formatDate(snapshot.checkedAt, getLocale()) : undefined,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {!snapshot && loading ? (
        <ContentSkeleton variant="list" label={t(($) => $.migrationLoading)} />
      ) : !snapshot ? (
        <p className={styles.empty}>{t(($) => $.migrationUnavailable)}</p>
      ) : (
        <>
          <div className={styles.workspace} data-detail={Boolean(detail)}>
            <section className={styles.list} aria-label={t(($) => $.migrationHistory)}>
              <div className={styles.listHeading}>
                <h2>{t(($) => $.migrationHistory)}</h2>
                <span className={styles.count} aria-live="polite">
                  {rows.length} / {snapshot.migrations.length}
                </span>
              </div>
              <div className={styles.filters}>
                <FloatingField label={t(($) => $.search)}>
                  <input
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value)
                      setPage(0)
                    }}
                  />
                </FloatingField>
                <FloatingField label={t(($) => $.status)}>
                  <SearchSelect
                    aria-label={t(($) => $.status)}
                    value={state}
                    onChange={(event) => {
                      setState(event.target.value)
                      setPage(0)
                    }}
                  >
                    <option value="">{t(($) => $.any)}</option>
                    {Array.from(new Set(snapshot.migrations.map((row) => row.state))).map(
                      (value) => (
                        <option key={value}>{value}</option>
                      ),
                    )}
                  </SearchSelect>
                </FloatingField>
              </div>
              <div
                className={styles.tableScroll}
                tabIndex={0}
                role="region"
                aria-label={t(($) => $.migrationHistory)}
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        t(($) => $.version),
                        t(($) => $.migrationDescription),
                        t(($) => $.status),
                        t(($) => $.installedOn),
                        t(($) => $.duration),
                      ].map((label) => (
                        <th key={label} scope="col">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <tr key={row.id} aria-selected={selected === row.id}>
                        <td>
                          <button
                            onClick={() => {
                              setSelected(row.id)
                              setTab('info')
                            }}
                          >
                            {row.version || '—'}
                          </button>
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              setSelected(row.id)
                              setTab('info')
                            }}
                          >
                            {row.description}
                          </button>
                          <small>{row.script}</small>
                        </td>
                        <td>
                          <span className={styles.status} data-state={row.state}>
                            {row.state}
                          </span>
                        </td>
                        <td>{row.installedOn ? formatDate(row.installedOn, getLocale()) : '—'}</td>
                        <td>{row.executionTimeMs === null ? '—' : row.executionTimeMs + ' ms'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className={styles.noResults}>{t(($) => $.noMigrations)}</p>}
              <nav className={styles.pagination} aria-label={t(($) => $.migrationHistory)}>
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  {t(($) => $.previous)}
                </button>
                <span>
                  {totalPages > 0 && t(($) => $.page, { page: page + 1, total: totalPages })}
                </span>
                <button disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)}>
                  {t(($) => $.next)}
                </button>
              </nav>
            </section>
            {detail && (
              <MigrationPanel
                key={detail.id}
                detail={detail}
                tab={tab}
                setTab={setTab}
                close={() => setSelected(undefined)}
              />
            )}
          </div>
        </>
      )}
    </>
  )
}
function MigrationPanel({
  detail,
  tab,
  setTab,
  close,
}: {
  detail: Migration
  tab: string
  setTab: (value: string) => void
  close: () => void
}) {
  const { t } = useTranslation('exercises')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('flyway-copy', error)
  return (
    <aside className={styles.panel}>
      <button className={styles.quietButton} onClick={close}>
        {t(($) => $.closeDetail)}
      </button>
      <h2>{detail.description}</h2>
      <SegmentedControl
        label={t(($) => $.migrationDescription)}
        value={tab}
        options={[
          { value: 'info', label: t(($) => $.executionInfo) },
          { value: 'sql', label: 'SQL' },
        ]}
        onChange={setTab}
      />
      {tab === 'info' ? (
        <dl>
          {[
            [t(($) => $.version), detail.version],
            [t(($) => $.status), detail.state],
            [t(($) => $.script), detail.script],
            [
              t(($) => $.installedOn),
              detail.installedOn ? formatDate(detail.installedOn, getLocale()) : null,
            ],
            [t(($) => $.installedBy), detail.installedBy],
            [t(($) => $.checksum), detail.checksum],
            [
              t(($) => $.duration),
              detail.executionTimeMs === null ? null : detail.executionTimeMs + ' ms',
            ],
          ].map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <>
          <p>{t(($) => $.bundledSql)}</p>
          {detail.sql === null ? (
            <p>{t(($) => $.missingSql)}</p>
          ) : (
            <>
              <button
                className={styles.quietButton}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(detail.sql || '')
                    .then(() => setCopied(true))
                    .catch((failure: unknown) => setError(describeError(failure)))
                }}
              >
                {copied ? t(($) => $.copied) : t(($) => $.copySql)}
              </button>
              <pre className={styles.sql}>
                <code>
                  {detail.sql.split('\n').map((line, index) => (
                    <span key={index}>
                      <i aria-hidden="true">{index + 1}</i>
                      {line}
                      {'\n'}
                    </span>
                  ))}
                </code>
              </pre>
            </>
          )}
        </>
      )}
    </aside>
  )
}
