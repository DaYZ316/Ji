import { AdminLink } from "../shared/AdminAccess"
import { Brand } from "../shared/Brand"
import { Link } from 'react-router'
import { useAuth } from '../shared/auth'
import { useEffect, useState } from 'react'
import { ApiError } from '../shared/api/client'
import { getHealth } from '../shared/api/health'
import styles from './HomePage.module.css'

type ConnectionState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'unavailable'; message: string }

export function HomePage() {
  const auth = useAuth()
  const [connection, setConnection] = useState<ConnectionState>({ kind: 'loading' })
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getHealth(controller.signal)
      .then(() => setConnection({ kind: 'ready' }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setConnection({
          kind: 'unavailable',
          message:
            error instanceof ApiError && error.status === 503
              ? '服务暂不可用，请稍后重试。'
              : '暂时无法连接服务，请稍后重试。',
        })
      })

    return () => controller.abort()
  }, [request])

  const loading = connection.kind === 'loading'
  const status =
    connection.kind === 'ready' ? '已连接' : loading ? '正在连接' : '连接异常'

  function refresh() {
    setConnection({ kind: 'loading' })
    setRequest((value) => value + 1)
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.name}><Brand /></h1>
      <p>{auth.status === 'ready' ? <><Link to="/account">个人中心</Link> · <Link to="/membership">会员</Link></> : <><Link to="/login">登录</Link> · <Link to="/register">注册</Link></>} <AdminLink /></p>
      <section className={styles.connection} aria-labelledby="connection-title">
        <div className={styles.summary}>
          <h2 id="connection-title">服务连接</h2>
          <p className={styles.status} role="status" aria-live="polite">
            <span className={styles.dot} data-state={connection.kind} aria-hidden="true" />
            {status}
          </p>
          {connection.kind === 'unavailable' && (
            <p className={styles.message}>{connection.message}</p>
          )}
        </div>
        <button type="button" disabled={loading} onClick={refresh} className={styles.refresh}>
          {loading ? '连接中…' : '重新检查'}
        </button>
      </section>
    </main>
  )
}
