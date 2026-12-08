import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Pagination } from '@/shared/ui/Pagination'
import { FloatingField } from '@/shared/ui/FloatingField'
import { Button } from '@/shared/ui/Button'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { RefreshButton } from '@/shared/ui/RefreshButton'
import { Table } from '@/shared/ui/Table'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { AdminOnly } from './AdminOnly'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import { type FlywaySnapshot, getFlywaySnapshot, type Migration } from './api'
import styles from './FlywayPage.module.css'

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
  const navigate = useNavigate()
  const headingReveal = useReveal<HTMLDivElement>()
  const overviewReveal = useReveal<HTMLDListElement>()
  const [params, setParams] = useSearchParams()
  const [snapshot, setSnapshot] = useState<FlywaySnapshot>()
  const [error, setError] = useState<ErrorDescription>()
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const forceRefresh = useRef(false)
  const [queryDraft, setQueryDraft] = useState(() => params.get('query') || '')
  const query = params.get('query') || ''
  const status = params.get('status') || ''
  const parsedPage = Number(params.get('page') || 0)
  const requestedPage =
    Number.isSafeInteger(parsedPage) && parsedPage >= 0 && parsedPage <= 1000000 ? parsedPage : 0
  useErrorNotification('flyway-read', error)
  useEffect(() => {
    const onRefresh = () => {
      forceRefresh.current = true
      setLoading(true)
      setError(undefined)
      setReload((value) => value + 1)
    }
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const refresh = forceRefresh.current
    forceRefresh.current = false
    getFlywaySnapshot({ page: requestedPage, query, status, refresh }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setSnapshot(data)
        setError(undefined)
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(describeError(failure))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [query, status, requestedPage, reload])
  // Keep typing local, then write the query into the URL so it survives the detail route.
  useEffect(() => {
    if (queryDraft === query) return
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(undefined)
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (queryDraft) next.set('query', queryDraft)
          else next.delete('query')
          next.delete('page')
          return next
        },
        { preventScrollReset: true, replace: true },
      )
    }, 300)
    return () => window.clearTimeout(timer)
  }, [queryDraft, query, setParams])

  function beginRequest() {
    setLoading(true)
    setError(undefined)
  }

  function updateParams(update: (next: URLSearchParams) => void) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        update(next)
        return next
      },
      { preventScrollReset: true, replace: true },
    )
  }

  function openDetail(row: Migration) {
    if (!snapshot) return
    const from = new URLSearchParams()
    if (query) from.set('query', query)
    if (status) from.set('status', status)
    if (snapshot.page > 0) from.set('page', String(snapshot.page))
    void navigate('/admin/flyway/' + encodeURIComponent(row.id), {
      state: { from: '/admin/flyway' + (from.size ? '?' + from.toString() : '') },
    })
  }

  return (
    <>
      <AdminNavigation />
      <div ref={headingReveal} className={styles.heading}>
        <h1>Flyway · {t(($) => $.migrations)}</h1>
        <Tooltip content={t(($) => $.refresh)} side="bottom">
          <RefreshButton
            variant="header"
            busy={loading}
            aria-label={t(($) => $.refresh)}
            onClick={() => {
              forceRefresh.current = true
              beginRequest()
              updateParams((next) => next.delete('page'))
              setReload((value) => value + 1)
            }}
          />
        </Tooltip>
      </div>
      <dl ref={overviewReveal} className={styles.overview} data-validation={snapshot?.validation}>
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
        <section
          className={styles.list}
          aria-label={t(($) => $.migrationHistory)}
          aria-busy={loading}
        >
          <div className={styles.listHeading}>
            <h2>{t(($) => $.migrationHistory)}</h2>
            <span className={styles.count} aria-live="polite">
              {snapshot.totalElements} / {snapshot.allCount}
            </span>
          </div>
          <div className={styles.filters}>
            <FloatingField label={t(($) => $.search)}>
              <input value={queryDraft} onChange={(event) => setQueryDraft(event.target.value)} />
            </FloatingField>
            <FloatingField label={t(($) => $.status)}>
              <SearchSelect
                aria-label={t(($) => $.status)}
                value={status}
                onChange={(event) => {
                  const value = event.target.value
                  beginRequest()
                  updateParams((next) => {
                    if (value) next.set('status', value)
                    else next.delete('status')
                    next.delete('page')
                  })
                }}
              >
                <option value="">{t(($) => $.any)}</option>
                {snapshot.states.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </SearchSelect>
            </FloatingField>
          </div>
          <Table label={t(($) => $.migrationHistory)}>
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
              {snapshot.migrations.map((row) => (
                <tr key={row.id}>
                  <td className="numeric" data-label={t(($) => $.version)}>
                    {row.version || t(($) => $.initialization)}
                  </td>
                  <td data-label={t(($) => $.migrationDescription)}>
                    <span className={styles.description}>
                      {row.description}
                      <small>{row.script}</small>
                    </span>
                  </td>
                  <td data-label={t(($) => $.status)}>
                    <span className={styles.status} data-state={row.state}>
                      {row.state}
                    </span>
                  </td>
                  <td className="numeric" data-label={t(($) => $.installedOn)}>
                    {row.installedOn ? formatDate(row.installedOn, getLocale()) : '—'}
                  </td>
                  <td className="numeric" data-label={t(($) => $.duration)}>
                    {row.executionTimeMs === null ? '—' : row.executionTimeMs + ' ms'}
                  </td>
                  <td>
                    <Button
                      className={styles.rowAction}
                      variant="secondary"
                      width="compact"
                      disabled={!row.version}
                      aria-label={t(($) => $.viewDetailNamed, {
                        version: row.version || row.description,
                      })}
                      onClick={() => openDetail(row)}
                    >
                      {t(($) => $.viewDetail)}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!snapshot.migrations.length && (
            <p className={styles.noResults}>{t(($) => $.noMigrations)}</p>
          )}
          <Pagination
            className={styles.pagination}
            label={t(($) => $.migrationHistory)}
            page={snapshot.page}
            totalPages={snapshot.totalPages}
            onPageChange={(next) => {
              beginRequest()
              updateParams((current) => {
                if (next) current.set('page', String(next))
                else current.delete('page')
              })
            }}
          />
        </section>
      )}
    </>
  )
}
