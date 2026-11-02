import { SearchSelect } from '@/shared/ui/SearchSelect'
import { FloatingField } from '@/shared/ui/FloatingField'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { UserStatus } from '@/shared/api/account'
import { AdminOnly } from './AdminOnly'
import { describeError } from '@/shared/api/client'
import { getUsers, type UserPage } from './api'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import styles from './UsersPage.module.css'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useTranslation } from 'react-i18next'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'

export function UsersPage() {
  return (
    <Shell wide>
      <AdminOnly>
        <AdminNavigation />
        <Users />
      </AdminOnly>
    </Shell>
  )
}
function Users() {
  const { t } = useTranslation('users')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState<number>()
  function search(event: FormEvent) {
    event.preventDefault()
    if (query !== draft.trim()) setTotal(undefined)
    setQuery(draft.trim())
    setPage(0)
  }
  return (
    <>
      <div className={styles.heading}>
        <h1>{t(($) => $.title)}</h1>
        <span className="numeric" role="status">
          {total === undefined ? '' : t(($) => $.total, { count: total })}
        </span>
      </div>
      <p className={styles.intro}>{t(($) => $.description)}</p>
      <form className={styles.search} onSubmit={search}>
        <div>
          <FloatingField label={t(($) => $.username)}>
            <input
              id="user-query"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={128}
              placeholder={t(($) => $.searchPlaceholder)}
            />
          </FloatingField>
        </div>
        <div>
          <FloatingField label={t(($) => $.status)}>
            <SearchSelect
              id="user-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as UserStatus | '')
                setPage(0)
                setTotal(undefined)
              }}
            >
              <option value="">{t(($) => $.all)}</option>
              <option value="ACTIVE">{t(($) => $.statuses.ACTIVE)}</option>
              <option value="DISABLED">{t(($) => $.statuses.DISABLED)}</option>
            </SearchSelect>
          </FloatingField>
        </div>
        <button>{t(($) => $.search)}</button>
        <button
          className="secondary"
          type="button"
          onClick={() => {
            if (query || status) setTotal(undefined)
            setStatus('')
            setDraft('')
            setQuery('')
            setPage(0)
          }}
        >
          {t(($) => $.clear)}
        </button>
      </form>
      <Results
        key={JSON.stringify([query, page, status])}
        query={query}
        status={status}
        page={page}
        setPage={setPage}
        setTotal={setTotal}
      />
    </>
  )
}
function Results({
  query,
  status,
  page,
  setPage,
  setTotal,
}: {
  query: string
  status: UserStatus | ''
  page: number
  setPage: (page: number) => void
  setTotal: (total: number) => void
}) {
  const { t } = useTranslation('users')
  const [data, setData] = useState<UserPage>()
  const [error, setError] = useState<ErrorDescription>()
  useStartupTask('users', !!data || !!error)
  useErrorNotification('users', error)
  useEffect(() => {
    const controller = new AbortController()
    getUsers(query, page, status, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
          setTotal(result.totalElements)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(describeError(error))
      })
    return () => controller.abort()
  }, [query, page, status, setTotal])
  if (error) return null
  if (!data)
    return (
      <div className={styles.list}>
        <table>
          <caption className={styles.caption}>{t(($) => $.caption)}</caption>
          <thead>
            <tr>
              <th scope="col">{t(($) => $.identity)}</th>
              <th scope="col">{t(($) => $.role)}</th>
              <th scope="col">{t(($) => $.tier)}</th>
              <th scope="col">{t(($) => $.createdAt)}</th>
              <th scope="col">{t(($) => $.status)}</th>
              <th scope="col">{t(($) => $.actions)}</th>
            </tr>
          </thead>
        </table>
        <ContentSkeleton label={t(($) => $.loading)} variant="list" />
      </div>
    )
  return (
    <>
      {data.items.length === 0 ? (
        <p className={styles.state}>{page > 0 ? t(($) => $.outOfRange) : t(($) => $.empty)}</p>
      ) : (
        <div className={styles.list}>
          <table>
            <caption className={styles.caption}>{t(($) => $.caption)}</caption>
            <thead>
              <tr>
                <th scope="col">{t(($) => $.identity)}</th>
                <th scope="col">{t(($) => $.role)}</th>
                <th scope="col">{t(($) => $.tier)}</th>
                <th scope="col">{t(($) => $.createdAt)}</th>
                <th scope="col">{t(($) => $.status)}</th>
                <th scope="col">{t(($) => $.actions)}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((user) => (
                <tr key={user.id}>
                  <td className={styles.user}>
                    <Link to={'/users/' + user.id} className={styles.username}>
                      {user.nickname || user.username}
                    </Link>
                    <small>
                      {user.username} · {user.id}
                    </small>
                  </td>
                  <td className={styles.role} data-label={t(($) => $.role)}>
                    <span className="tag">{t(($) => $.roles[user.role])}</span>
                  </td>
                  <td data-label={t(($) => $.tier)}>
                    <span className="tag">{tierName(user.tier)}</span>
                  </td>
                  <td className="numeric" data-label={t(($) => $.createdAt)}>
                    {date(user.createdAt)}
                  </td>
                  <td className={styles.status} data-label={t(($) => $.status)}>
                    {t(($) => $.statuses[user.status])}
                  </td>
                  <td className={styles.rowAction}>
                    <Link to={'/users/' + user.id}>{t(($) => $.detail)}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className={styles.pagination} aria-label={t(($) => $.pagination)}>
        <span className="numeric">
          {t(($) => $.total, { count: data.totalElements })}
          {' · '}
          {data.totalPages === 0
            ? t(($) => $.noPages)
            : t(($) => $.page, { page: page + 1, total: data.totalPages })}
        </span>
        <div>
          <button
            className="secondary"
            disabled={page === 0}
            onClick={() => setPage(Math.max(0, Math.min(page - 1, data.totalPages - 1)))}
          >
            {t(($) => $.previous)}
          </button>
          <button
            className="secondary"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            {t(($) => $.next)}
          </button>
        </div>
      </nav>
    </>
  )
}
