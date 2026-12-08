import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Pagination } from '@/shared/ui/Pagination'
import { FloatingField } from '@/shared/ui/FloatingField'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { UserStatus } from '@/shared/api/account'
import { AdminOnly } from './AdminOnly'
import { describeError } from '@/shared/api/client'
import { getUsers, type UserPage } from './api'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { Button } from '@/shared/ui/Button'
import { Avatar } from '@/shared/ui/Avatar'
import { Table } from '@/shared/ui/Table'
import styles from './UsersPage.module.css'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useTranslation } from 'react-i18next'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'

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
  const { t: commonText } = useTranslation('common')
  const headingReveal = useReveal<HTMLDivElement>()
  const searchReveal = useReveal<HTMLFormElement>()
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
      <div ref={headingReveal} className={styles.heading}>
        <h1>{t(($) => $.title)}</h1>
        <span className="numeric" role="status">
          {total === undefined ? '' : t(($) => $.total, { count: total })}
        </span>
      </div>
      <p className={styles.intro}>{t(($) => $.description)}</p>
      <form ref={searchReveal} className={styles.search} onSubmit={search}>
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
        <Button type="submit">{t(($) => $.search)}</Button>
        <Button
          variant="secondary"
          motion="rise"
          className={styles.reset}
          onClick={() => {
            if (query || status) setTotal(undefined)
            setStatus('')
            setDraft('')
            setQuery('')
            setPage(0)
          }}
        >
          {commonText(($) => $.actions.reset)}
        </Button>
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
  const navigate = useNavigate()
  const [data, setData] = useState<UserPage>()
  const [error, setError] = useState<ErrorDescription>()
  const [refreshRev, setRefreshRev] = useState(0)
  useStartupTask('users', !!data || !!error)
  useErrorNotification('users', error)
  useEffect(() => {
    const onRefresh = () => setRefreshRev((value) => value + 1)
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    getUsers(query, page, status, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
          setError(undefined)
          setTotal(result.totalElements)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(describeError(error))
      })
    return () => controller.abort()
  }, [query, page, status, setTotal, refreshRev])
  if (error) return null
  if (!data)
    return (
      <div className={styles.loading}>
        <Table label={t(($) => $.caption)}>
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
        </Table>
        <ContentSkeleton label={t(($) => $.loading)} variant="list" />
      </div>
    )
  return (
    <>
      {data.items.length === 0 ? (
        <p className={styles.state}>{page > 0 ? t(($) => $.outOfRange) : t(($) => $.empty)}</p>
      ) : (
        <Table className={styles.table} label={t(($) => $.caption)}>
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
                <td>
                  <span className={styles.identity}>
                    <span className={styles.avatar}>
                      <Avatar seed={user.id} url={user.avatarUrl} />
                    </span>
                    <span className={styles.user}>
                      <Link to={'/users/' + user.id} className={styles.username}>
                        {user.nickname || user.username}
                      </Link>
                      <small>
                        {user.username} · {user.id}
                      </small>
                    </span>
                  </span>
                </td>
                <td data-label={t(($) => $.role)}>
                  <span className="tag">{t(($) => $.roles[user.role])}</span>
                </td>
                <td data-label={t(($) => $.tier)}>
                  <span className="tag">{tierName(user.tier)}</span>
                </td>
                <td className="numeric" data-label={t(($) => $.createdAt)}>
                  {date(user.createdAt)}
                </td>
                <td data-label={t(($) => $.status)}>{t(($) => $.statuses[user.status])}</td>
                <td>
                  <Button
                    variant="secondary"
                    className={styles.rowAction}
                    onClick={() => {
                      void navigate('/users/' + user.id)
                    }}
                  >
                    {t(($) => $.detail)}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        className={styles.pagination}
        label={t(($) => $.pagination)}
        page={page}
        totalPages={data.totalPages}
        onPageChange={setPage}
        summary={t(($) => $.total, { count: data.totalElements })}
      />
    </>
  )
}
