import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AdminOnly } from './AdminOnly'
import { ApiError, describeError } from '@/shared/api/client'
import { getUsers, type UserPage } from './api'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import styles from './UsersPage.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useTranslation } from 'react-i18next'

export function UsersPage() {
  return (
    <Shell wide>
      <AdminOnly>
        <Users />
      </AdminOnly>
    </Shell>
  )
}
function Users() {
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
        <h1>用户列表</h1>
        <span className="numeric" role="status">
          {total === undefined ? '' : '共 ' + total + ' 位用户'}
        </span>
      </div>
      <p className={styles.intro}>查看账号身份、会员等级与注册信息。</p>
      <form className={styles.search} onSubmit={search}>
        <div>
          <label htmlFor="user-query">用户名</label>
          <input
            id="user-query"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={128}
            placeholder="搜索用户名"
          />
        </div>
        <button>搜索</button>
        <button
          className="secondary"
          type="button"
          onClick={() => {
            if (query) setTotal(undefined)
            setDraft('')
            setQuery('')
            setPage(0)
          }}
        >
          清空
        </button>
      </form>
      <Results
        key={JSON.stringify([query, page])}
        query={query}
        page={page}
        setPage={setPage}
        setTotal={setTotal}
      />
    </>
  )
}
function Results({
  query,
  page,
  setPage,
  setTotal,
}: {
  query: string
  page: number
  setPage: (page: number) => void
  setTotal: (total: number) => void
}) {
  const { t } = useTranslation('common')
  const [data, setData] = useState<UserPage>()
  const [error, setError] = useState<{ denied: boolean; message: ErrorDescription }>()
  const [attempt, setAttempt] = useState(0)
  useErrorNotification('users', error?.message, error?.denied ? 'denied' : 'users')
  useEffect(() => {
    const controller = new AbortController()
    getUsers(query, page, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
          setTotal(result.totalElements)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setError({
            denied: error instanceof ApiError && error.status === 403,
            message: describeError(error),
          })
      })
    return () => controller.abort()
  }, [query, page, attempt, setTotal])
  if (error)
    return (
      <div className={styles.state}>
        <ErrorNotice id="users" error={error.message} title={error.denied ? 'denied' : 'users'} />
        {error.denied ? (
          <Link className="button" to="/">
            返回主页
          </Link>
        ) : (
          <button
            className="secondary"
            onClick={() => {
              setError(undefined)
              setAttempt((n) => n + 1)
            }}
          >
            重试
          </button>
        )}
      </div>
    )
  if (!data)
    return (
      <div className={styles.state}>
        <LoadingState label={t(($) => $.loading.users)} layout="block" />
      </div>
    )
  return (
    <>
      {data.items.length === 0 ? (
        <p className={styles.state}>
          {page > 0 ? '当前页已超出范围，请返回上一页。' : '没有匹配的用户。'}
        </p>
      ) : (
        <div className={styles.list}>
          <table>
            <caption className={styles.caption}>用户账号与会员信息</caption>
            <thead>
              <tr>
                <th scope="col">用户名 / UUID</th>
                <th scope="col">身份</th>
                <th scope="col">会员等级</th>
                <th scope="col">注册时间</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((user) => (
                <tr key={user.id}>
                  <td className={styles.user}>
                    <span className={styles.username}>{user.username}</span>
                    <small>{user.id}</small>
                  </td>
                  <td className={styles.role} data-label="身份">
                    <span className="tag">{user.role === 'ADMIN' ? '管理员' : '用户'}</span>
                  </td>
                  <td data-label="会员">
                    <span className="tag">{tierName[user.tier]}</span>
                  </td>
                  <td className="numeric" data-label="注册时间">
                    {date(user.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className={styles.pagination} aria-label="用户分页">
        <span className="numeric">
          共 {data.totalElements}
          {' 位 · '}
          {data.totalPages === 0
            ? '暂无分页'
            : '第 ' + (page + 1) + ' 页 / 共 ' + data.totalPages + ' 页'}
        </span>
        <div>
          <button
            className="secondary"
            disabled={page === 0}
            onClick={() => setPage(Math.max(0, Math.min(page - 1, data.totalPages - 1)))}
          >
            上一页
          </button>
          <button
            className="secondary"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </button>
        </div>
      </nav>
    </>
  )
}
