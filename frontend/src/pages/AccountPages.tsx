import { AdminLink } from "../shared/AdminAccess"
import { Brand } from "../shared/Brand"
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { authenticate, changePassword, errorMessage, logout, restoreSession } from '../shared/api/client'
import { date, getMembership, getUser, statusName, tierName, type Membership, type User } from '../shared/api/account'
import { useAuth } from '../shared/auth'
import styles from './Account.module.css'

export function Shell({ children }: { children: ReactNode }) {
  const auth = useAuth()
  return <main className={styles.page}><nav className={styles.nav} aria-label="主导航"><Brand />{auth.status === 'ready' ? <><Link to="/account">个人中心</Link><Link to="/membership">会员</Link></> : <><Link to="/login">登录</Link><Link to="/register">注册</Link></>}<AdminLink /></nav>{children}</main>
}
export function Protected({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.status === 'loading') return <Shell><p role="status">正在恢复登录…</p></Shell>
  if (auth.status === 'error') return <Shell><p role="alert">{auth.message}</p><button className={styles.button} onClick={() => void restoreSession()}>重试</button></Shell>
  if (auth.status === 'anonymous') return <Navigate to={'/login?returnTo=' + encodeURIComponent(location.pathname + location.search)} replace />
  return children
}
function destination(search: string) {
  const value = new URLSearchParams(search).get('returnTo')
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !/[\r\n]/.test(value) && !/^\/(login|register)([/?#]|$)/.test(value) ? value : '/account'
}
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const register = mode === 'register'
  if (auth.status === 'ready') return <Navigate to={destination(location.search)} replace />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const password = String(values.get('password'))
    if (register && password !== values.get('confirmPassword')) { setError('两次输入的密码不一致。'); return }
    setError(''); setBusy(true)
    try { await authenticate(mode, String(values.get('username')), password); navigate(destination(location.search), { replace: true }) }
    catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <Shell><h1>{register ? '注册账号' : '登录'}</h1><section className={styles.panel}>
    <form className={styles.form} onSubmit={event => void submit(event)}>
      <label>用户名<input name="username" autoComplete="username" required pattern="[A-Za-z0-9_]{3,32}" minLength={3} maxLength={32} aria-describedby="username-help" /></label>
      <small id="username-help" className={styles.help}>3～32 位字母、数字或下划线，不区分大小写。</small>
      <label>密码<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 12 : 1} maxLength={128} /></label>
      <small className={styles.help}>{register ? '12～128 个字符。' : '请输入账号密码。'}</small>
      {register && <label>确认密码<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {new URLSearchParams(location.search).has('passwordChanged') && <p role="status">密码已修改，请重新登录。</p>}
      <button disabled={busy || auth.status === 'loading'}>{busy ? '正在提交…' : register ? '注册并登录' : '登录'}</button>
    </form>
    <p><Link to={(register ? '/login' : '/register') + location.search}>{register ? '已有账号，去登录' : '没有账号，去注册'}</Link></p>
    <p className={styles.help}>暂不提供自助找回密码，请妥善保存密码。</p>
  </section></Shell>
}
function useAccountData() {
  const [data, setData] = useState<{ user: User; membership: Membership } | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([getUser(controller.signal), getMembership(controller.signal)])
      .then(([user, membership]) => { setData({ user, membership }); setError('') })
      .catch((error: unknown) => { if (!controller.signal.aborted) setError(errorMessage(error)) })
    return () => controller.abort()
  }, [attempt])
  return { data, error, retry: () => { setError(''); setAttempt(value => value + 1) } }
}
function LoadState({ error, retry }: { error: string; retry: () => void }) {
  return error ? <><p className={styles.error} role="alert">{error}</p><button className={styles.button} onClick={retry}>重试</button></> : <p role="status">正在读取账号信息…</p>
}
export function AccountPage() {
  const { data, error, retry } = useAccountData()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    if (values.get('newPassword') !== values.get('confirmPassword')) { setFormError('两次输入的密码不一致。'); return }
    setBusy(true); setFormError('')
    try { await changePassword(String(values.get('currentPassword')), String(values.get('newPassword'))); navigate('/login?passwordChanged=1', { replace: true }) }
    catch (error) { setFormError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  async function exit() {
    setBusy(true); setFormError('')
    try { await logout(); navigate('/login', { replace: true }) }
    catch (error) { setFormError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <Shell><h1>个人中心</h1>{!data ? <LoadState error={error} retry={retry} /> : <section className={styles.panel}><dl className={styles.details}>
    <dt>用户名</dt><dd>{data.user.username}</dd><dt>身份</dt><dd>{data.user.role === 'ADMIN' ? '管理员' : '用户'}</dd><dt>用户 ID</dt><dd>{data.user.id}</dd><dt>注册时间</dt><dd>{date(data.user.createdAt)}</dd>
    <dt>当前等级</dt><dd>{tierName[data.membership.tier]} · <Link to="/membership">查看会员</Link></dd>
  </dl></section>}
  <section className={styles.panel}><h2>修改密码</h2><p>修改成功后，所有设备需要重新登录。</p>
    <form className={styles.form} onSubmit={event => void password(event)}>
      <label>原密码<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={128} /></label>
      <label>新密码<input type="password" name="newPassword" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
      <label>确认新密码<input type="password" name="confirmPassword" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
      {formError && <p className={styles.error} role="alert">{formError}</p>}<button disabled={busy}>{busy ? '正在处理…' : '修改密码'}</button>
    </form>
  </section><button className={styles.button} disabled={busy} onClick={() => void exit()}>退出登录</button></Shell>
}
export function MembershipPage() {
  const { data, error, retry } = useAccountData()
  return <Shell><h1>会员</h1>{!data ? <LoadState error={error} retry={retry} /> : <section className={styles.panel}>
    <h2>当前等级：{tierName[data.membership.tier]}</h2><p>订阅状态：{statusName[data.membership.status]}</p>
    {data.membership.subscriptionTier && <p>订阅等级：{tierName[data.membership.subscriptionTier]}</p>}
    {data.membership.startsAt && <p>生效时间：{date(data.membership.startsAt)}</p>}
    {data.membership.startsAt && <p>到期时间：{data.membership.expiresAt ? date(data.membership.expiresAt) : '暂未设置'}</p>}
  </section>}<section className={styles.panel}><h2>会员等级</h2><ul className={styles.tiers}>
    <li><strong>普通用户</strong>：注册后的默认等级。</li><li><strong>会员</strong>：第一档会员等级。</li><li><strong>高级会员</strong>：包含会员资格的第二档等级。</li>
  </ul><p>具体业务权益尚未开放，付费开通尚未开放。</p></section></Shell>
}
