import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from './auth'
import { getUser, type User } from './api/account'
import { errorMessage } from './api/client'

function useCurrentUser() {
  const auth = useAuth()
  const [result, setResult] = useState<{ auth: typeof auth; user?: User; error?: string }>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (auth.status !== 'ready') return
    const controller = new AbortController()
    getUser(controller.signal).then(user => { if (!controller.signal.aborted) setResult({ auth, user }) })
      .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ auth, error: errorMessage(error) }) })
    return () => controller.abort()
  }, [auth, attempt])
  return { user: result?.auth === auth ? result.user : undefined, error: result?.auth === auth ? result.error : undefined, retry: () => retry(n => n + 1) }
}
export function AdminLink() {
  const { user } = useCurrentUser()
  return user?.role === 'ADMIN' ? <Link to="/users">用户列表</Link> : null
}
export function AdminOnly({ children }: { children: ReactNode }) {
  const { user, error, retry } = useCurrentUser()
  if (error) return <><p role="alert">{error}</p><button onClick={retry}>重试</button></>
  if (!user) return <p role="status">正在检查权限…</p>
  if (user.role !== 'ADMIN') return <><h1>无权限</h1><p>仅管理员可以查看用户列表。</p><Link to="/">返回首页</Link></>
  return children
}
