import { ErrorText } from '@/shared/ui/ErrorText'
import type { ErrorDescription } from '@/shared/api/errors'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { authenticate, describeError } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/useAuth'
import { Brand } from '@/shared/ui/Brand'
import { Shell } from '@/shared/layout/Shell'
import { LanguageButton } from '@/shared/layout/LanguageButton'
import { ThemeButton } from '@/shared/layout/ThemeButton'
import { getLocale } from '@/shared/i18n/i18n'
import styles from './Account.module.css'
import { RhythmBackground } from './RhythmBackground'
import { LoginOptions } from './LoginOptions'
import { LoginCredentials } from './LoginCredentials'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useTranslation } from 'react-i18next'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'

function destination(search: string) {
  const value = new URLSearchParams(search).get('returnTo')
  return value &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/[\r\n]/.test(value) &&
    !/^\/(login|register)([/?#]|$)/.test(value)
    ? value
    : '/home'
}
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [loginStep, setLoginStep] = useState<'username' | 'password'>('username')
  const [loginUsername, setLoginUsername] = useState('')
  const toast = useToast()
  const register = mode === 'register'
  const fieldError = error?.kind === 'local' && error.key === 'passwordMismatch'
  useErrorNotification('authenticate', fieldError ? undefined : error, mode)
  if (auth.status === 'ready') return <Navigate to={destination(location.search)} replace />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || auth.status === 'loading') return
    if (!register && loginStep === 'username') {
      setLoginUsername(new FormData(event.currentTarget).get('username') as string)
      setLoginStep('password')
      return
    }
    toast.dismiss('authenticate')
    setError(undefined)
    const values = new FormData(event.currentTarget)
    const password = values.get('password') as string
    if (register && password !== values.get('confirmPassword')) {
      setError({ kind: 'local', key: 'passwordMismatch' })
      return
    }
    setBusy(true)
    try {
      await authenticate(mode, values.get('username') as string, password)
      await navigate(destination(location.search), { replace: true })
    } catch (error) {
      setError(describeError(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell fullWidth footer={false}>
      <div className={styles.auth}>
        <section
          className={`${styles.story} ${register ? '' : styles.storyRhythm}`}
          aria-labelledby="brand-statement"
        >
          {!register && <RhythmBackground />}
          <h2 id="brand-statement">
            让每一次进步，
            <br />
            都有迹可循
          </h2>
          <p>
            为训练与饮食的规划记录而准备。
            <br />
            从这里开始，慢慢积累自己的进步。
          </p>
        </section>
        <section className={styles.authPanel} aria-labelledby="auth-title">
          <Link className={styles.back} to="/" lang="zh-CN">
            <svg className={styles.backArrow} viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span className={styles.backText}>{accountText(($) => $.backHome)}</span>
            <svg
              className={styles.backArrowNext}
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <nav
            className={styles.authActions}
            aria-label={t(($) => $.header.actions)}
            lang={getLocale()}
          >
            <LanguageButton />
            <ThemeButton />
          </nav>
          <div
            className={`${styles.authContent} ${register ? '' : styles.loginContent}`}
            data-step={register ? undefined : loginStep}
          >
            <div className={styles.authBrand}>
              <Brand showName={false} />
            </div>
            <h1 id="auth-title">{register ? '注册账号' : '欢迎回来'}</h1>
            {register && <p className={styles.subtitle}>建立你的账号，开始与迹同行。</p>}
            <form className={styles.form} onSubmit={(event) => void submit(event)}>
              {!register ? (
                <LoginCredentials
                  step={loginStep}
                  usernameValue={loginUsername}
                  onBack={() => setLoginStep('username')}
                  busy={busy || auth.status === 'loading'}
                />
              ) : (
                <>
                  <div className={styles.field}>
                    <label htmlFor="username">用户名</label>
                    <input
                      id="username"
                      name="username"
                      autoComplete="username"
                      placeholder={register ? undefined : '输入用户名'}
                      required
                      pattern={register ? '[A-Za-z0-9_]{6,16}' : '[A-Za-z0-9_]{3,32}'}
                      minLength={register ? 6 : 3}
                      maxLength={register ? 16 : 32}
                      aria-describedby={register ? 'username-help' : undefined}
                    />
                    {register && (
                      <small id="username-help" className={styles.help}>
                        6～16 位字母、数字或下划线，不区分大小写。
                      </small>
                    )}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="password">密码</label>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      placeholder={register ? undefined : '输入密码'}
                      autoComplete={register ? 'new-password' : 'current-password'}
                      required
                      minLength={register ? 8 : 1}
                      maxLength={register ? 64 : 128}
                      aria-describedby={register ? 'password-help' : undefined}
                    />
                    {register && (
                      <small id="password-help" className={styles.help}>
                        8～64 个字符。
                      </small>
                    )}
                  </div>
                </>
              )}
              {register && (
                <div className={styles.field}>
                  <label htmlFor="confirm-password">确认密码</label>
                  <input
                    id="confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={64}
                    aria-invalid={fieldError}
                    aria-describedby={fieldError ? 'auth-feedback' : undefined}
                  />
                </div>
              )}
              <div id="auth-feedback" className={styles.feedback}>
                {fieldError && (
                  <p role="alert">
                    <ErrorText error={error} />
                  </p>
                )}
                {new URLSearchParams(location.search).has('passwordChanged') && (
                  <p className={styles.success} role="status">
                    密码已修改，请重新登录。
                  </p>
                )}
              </div>
              {register ? (
                <LoadingButton
                  busy={busy}
                  busyLabel={t(($) => $.loading.submitting)}
                  disabled={auth.status === 'loading'}
                >
                  {t(($) => $.actions.register)}
                </LoadingButton>
              ) : (
                <div className={styles.loginStage} data-step={loginStep}>
                  <div className={styles.loginOauthStage} inert={loginStep !== 'username'}>
                    <LoginOptions />
                  </div>
                  <div className={styles.loginPasswordStage} inert={loginStep !== 'password'}>
                    <LoadingButton
                      className={styles.loginSubmit}
                      busy={busy}
                      busyLabel={t(($) => $.loading.submitting)}
                      disabled={auth.status === 'loading' || loginStep !== 'password'}
                    >
                      {t(($) => $.actions.login)}
                    </LoadingButton>
                    <div className={styles.loginRecoveryMotion}>
                      <button
                        type="button"
                        className={styles.passwordRecovery}
                        onClick={() =>
                          toast.show({
                            id: 'password-recovery-unavailable',
                            title: '找回密码暂未开放',
                            tone: 'info',
                          })
                        }
                      >
                        找回密码
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </form>
            <p
              className={styles.switch}
              inert={!register && loginStep === 'password'}
              aria-hidden={!register && loginStep === 'password'}
            >
              {!register && <span>还没有账号？</span>}
              <Link to={(register ? '/login' : '/register') + location.search}>
                {register ? '已有账号，去登录' : '注册账号'}
              </Link>
            </p>
          </div>
          <footer className={styles.authFooter}>
            <a href="/fonts/licenses.html">{t(($) => $.navigation.licenses)}</a>
          </footer>
        </section>
      </div>
    </Shell>
  )
}
