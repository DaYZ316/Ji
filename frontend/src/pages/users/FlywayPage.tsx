import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Pagination } from '@/shared/ui/Pagination'
import { FloatingField } from '@/shared/ui/FloatingField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Button } from '@/shared/ui/Button'
import { useEffect, useRef, useState } from 'react'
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
  const [detailId, setDetailId] = useState<string>()
  const [detailOpen, setDetailOpen] = useState(false)
  const [tab, setTab] = useState('sql')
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
  // Keep the last viewed migration mounted so its content survives the closing animation.
  const detail = snapshot?.migrations.find((row) => row.id === detailId)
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
                  {Array.from(new Set(snapshot.migrations.map((row) => row.state))).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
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
                    <th scope="col">{t(($) => $.actions)}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.version || '—'}</td>
                      <td>
                        {row.description}
                        <small>{row.script}</small>
                      </td>
                      <td>
                        <span className={styles.status} data-state={row.state}>
                          {row.state}
                        </span>
                      </td>
                      <td>{row.installedOn ? formatDate(row.installedOn, getLocale()) : '—'}</td>
                      <td>{row.executionTimeMs === null ? '—' : row.executionTimeMs + ' ms'}</td>
                      <td>
                        <Button
                          className={styles.rowAction}
                          aria-label={t(($) => $.viewDetailNamed, {
                            version: row.version || row.description,
                          })}
                          onClick={() => {
                            setDetailId(row.id)
                            setTab('sql')
                            setDetailOpen(true)
                          }}
                        >
                          {t(($) => $.viewDetail)}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!rows.length && <p className={styles.noResults}>{t(($) => $.noMigrations)}</p>}
            <Pagination
              className={styles.pagination}
              label={t(($) => $.migrationHistory)}
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </section>
          <MigrationDetailDialog
            detail={detail}
            open={detailOpen}
            tab={tab}
            setTab={setTab}
            close={() => setDetailOpen(false)}
          />
        </>
      )}
    </>
  )
}
function MigrationDetailDialog({
  detail,
  open,
  tab,
  setTab,
  close,
}: {
  detail?: Migration
  open: boolean
  tab: string
  setTab: (value: string) => void
  close: () => void
}) {
  const { t } = useTranslation('exercises')
  const dialog = useRef<HTMLDialogElement>(null)
  const [copiedId, setCopiedId] = useState<string>()
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('flyway-copy', error)
  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = overflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])
  function copySql() {
    if (!detail) return
    const id = detail.id
    void navigator.clipboard
      .writeText(detail.sql || '')
      .then(() => setCopiedId(id))
      .catch((failure: unknown) => setError(describeError(failure)))
  }
  return (
    <dialog
      ref={dialog}
      className={styles.detailDialog}
      aria-labelledby="migration-detail-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      {detail && (
        <>
          <header className={styles.detailHeader}>
            <h2 id="migration-detail-title">
              <span className={styles.detailVersion}>{detail.version || '—'}</span>
              {detail.description}
            </h2>
            <Button
              className={styles.closeButton}
              aria-label={t(($) => $.closeDetail)}
              onClick={close}
              motion="rise"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </Button>
          </header>
          <div className={styles.detailTabs}>
            <SegmentedControl
              label={t(($) => $.migrationDetail)}
              value={tab}
              options={[
                { value: 'sql', label: 'SQL' },
                { value: 'info', label: t(($) => $.executionInfo) },
              ]}
              onChange={setTab}
            />
          </div>
          <div className={styles.detailBody}>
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
              <div>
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
                )}
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  )
}
