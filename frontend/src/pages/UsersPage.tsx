import { useEffect, useState, type FormEvent } from 'react'
import { AdminOnly } from '../shared/AdminAccess'
import { ApiError, errorMessage } from '../shared/api/client'
import { getUsers, tierName, date, type UserPage } from '../shared/api/account'
import { Shell } from './AccountPages'
import styles from './UsersPage.module.css'

export function UsersPage() { return <Shell><AdminOnly><Users /></AdminOnly></Shell> }
function Users() {
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  function search(event: FormEvent) { event.preventDefault(); setQuery(draft.trim()); setPage(0) }
  return <><h1>用户列表</h1><form className={styles.search} onSubmit={search}>
    <label>用户名<input value={draft} onChange={e => setDraft(e.target.value)} maxLength={128} placeholder="搜索用户名" /></label>
    <button>搜索</button><button type="button" onClick={() => { setDraft(''); setQuery(''); setPage(0) }}>清空</button>
  </form><Results key={JSON.stringify([query, page])} query={query} page={page} setPage={setPage} /></>
}
function Results({ query, page, setPage }: { query: string; page: number; setPage: (page: number) => void }) {
  const [data, setData] = useState<UserPage>()
  const [error, setError] = useState<{ denied: boolean; message: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getUsers(query, page, controller.signal).then(result => { if (!controller.signal.aborted) setData(result) })
      .catch((error: unknown) => { if (!controller.signal.aborted) setError({ denied: error instanceof ApiError && error.status === 403, message: errorMessage(error) }) })
    return () => controller.abort()
  }, [query, page, attempt])
  if (error) return <><p role="alert">{error.denied ? '无权限：仅管理员可以查看用户列表。' : error.message}</p>{!error.denied && <button onClick={() => { setError(undefined); setAttempt(n => n + 1) }}>重试</button>}</>
  if (!data) return <p role="status">正在读取用户…</p>
  return <><p role="status">共 {data.totalElements} 位用户</p>
    {data.items.length === 0 ? <p>{page > 0 ? '当前页已超出范围，请返回上一页。' : '没有匹配的用户。'}</p> : <div className={styles.list}>
      <table><caption className={styles.caption}>用户账号与会员信息</caption><thead><tr><th>用户名 / 用户 ID</th><th>身份</th><th>会员等级</th><th>注册时间</th></tr></thead>
      <tbody>{data.items.map(user => <tr key={user.id}><td>{user.username}<small>{user.id}</small></td><td>{user.role === 'ADMIN' ? '管理员' : '用户'}</td><td>{tierName[user.tier]}</td><td>{date(user.createdAt)}</td></tr>)}</tbody></table></div>}
    <nav className={styles.pagination} aria-label="用户分页"><button disabled={page === 0} onClick={() => setPage(Math.max(0, Math.min(page - 1, data.totalPages - 1)))}>上一页</button><span>{data.totalPages === 0 ? '暂无分页' : `第 ${page + 1} 页 / 共 ${data.totalPages} 页`}</span><button disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>下一页</button></nav></>
}
