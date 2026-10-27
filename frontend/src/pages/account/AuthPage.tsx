import { ErrorText } from '@/shared/ui/ErrorText'
import type { ErrorDescription } from '@/shared/api/errors'
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { announceGithubLogin, authenticate, describeError } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/useAuth'
import { Brand } from '@/shared/ui/Brand'
import { Shell } from '@/shared/layout/Shell'
import { LanguageButton } from '@/shared/layout/LanguageButton'
import { ThemeButton } from '@/shared/layout/ThemeButton'
import { getLocale } from '@/shared/i18n/i18n'
import styles from './Account.module.css'
import { RhythmBackground } from './RhythmBackground'
import { LoginOptions } from './LoginOptions'
import { LoginCredentials, ValidationHint } from './LoginCredentials'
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

function setLoginHoverOrigin(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const rect = button.getBoundingClientRect()
  button.style.setProperty('--login-hover-x', `${event.clientX - rect.left}px`)
  button.style.setProperty('--login-hover-y', `${event.clientY - rect.top}px`)
}

function AuthSubmitContent({ label }: { label: string }) {
  return (
    <span className={styles.loginSubmitBody}>
      <span className={styles.loginSubmitLabel}>{label}</span>
      <span className={styles.loginSubmitArrows} aria-hidden="true">
        <svg className={styles.loginSubmitArrow} viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      </span>
    </span>
  )
}

function PasswordVisibilityIcon({ visible }: { visible: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {visible && <path d="m4 4 16 16" />}
    </svg>
  )
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation('common')
  const { t: authText } = useTranslation('auth')
  const { t: accountText } = useTranslation('account')
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [loginStep, setLoginStep] = useState<'username' | 'password'>('username')
  const [loginUsername, setLoginUsername] = useState('')
  const [registerConfirmVisible, setRegisterConfirmVisible] = useState(false)
  const [registrationHint, setRegistrationHint] = useState<{
    field: string
    anchor: HTMLInputElement
    reason:
      | 'usernameRequired'
      | 'passwordRequired'
      | 'confirmPasswordRequired'
      | 'registerUsernameFormat'
      | 'registerPasswordFormat'
  }>()
  const toast = useToast()
  const handledOauth = useRef(false)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const result = params.get('oauth')
    if (!result || handledOauth.current) return
    if (result === 'success') {
      if (auth.status === 'loading' || auth.status === 'error') return
      if (auth.status === 'ready') {
        handledOauth.current = true
        announceGithubLogin()
        return
      }
    }
    handledOauth.current = true
    const reason =
      result === 'cancelled' || result === 'invalid_state' || result === 'disabled'
        ? result
        : 'failed'
    toast.show({
      id: 'github-oauth-result',
      title: <span lang="zh-CN">{accountText(($) => $.oauth[reason])}</span>,
      tone: 'error',
    })
    params.delete('oauth')
    void navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }, [accountText, auth.status, location.pathname, location.search, navigate, toast])
  const register = mode === 'register'
  const fieldError = error?.kind === 'local' && error.key === 'passwordMismatch'
  useErrorNotification('authenticate', fieldError ? undefined : error, mode)
  if (auth.status === 'ready') return <Navigate to={destination(location.search)} replace />
  function showRegistrationValidation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.target
    if (!(input instanceof HTMLInputElement)) return
    if (input !== event.currentTarget.querySelector('input:invalid')) return
    const reason = input.validity.valueMissing
      ? input.name === 'username'
        ? 'usernameRequired'
        : input.name === 'confirmPassword'
          ? 'confirmPasswordRequired'
          : 'passwordRequired'
      : input.name === 'username'
        ? 'registerUsernameFormat'
        : 'registerPasswordFormat'
    input.focus({ preventScroll: true })
    setRegistrationHint({ field: input.id, anchor: input, reason })
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || auth.status === 'loading') return
    if (loginStep === 'username') {
      setLoginUsername(new FormData(event.currentTarget).get('username') as string)
      setRegistrationHint(undefined)
      setError(undefined)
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
    <Shell fullWidth footer={false} contentLang={getLocale()}>
      <div className={`${styles.auth} ${register ? styles.registerPage : ''}`}>
        {!register && (
          <section
            className={`${styles.story} ${styles.storyRhythm}`}
            aria-labelledby="brand-statement"
          >
            <RhythmBackground />
            <h2 id="brand-statement">
              {authText(($) => $.story.titleFirst)}
              <br />
              {authText(($) => $.story.titleSecond)}
            </h2>
            <p>{authText(($) => $.story.description)}</p>
          </section>
        )}
        <section className={styles.authPanel} aria-labelledby="auth-title">
          <Link className={styles.back} to="/">
            <svg className={styles.backArrow} viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span className={styles.backText}>{authText(($) => $.backHome)}</span>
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
            className={`${styles.authContent} ${styles.loginContent} ${register ? styles.registerContent : ''}`}
            data-step={loginStep}
          >
            <div className={styles.authBrand}>
              <Brand showName={false} />
            </div>
            <h1 id="auth-title">
              {register ? authText(($) => $.register.title) : authText(($) => $.login.title)}
            </h1>
            <form
              className={styles.form}
              onSubmit={(event) => void submit(event)}
              onInvalidCapture={register ? showRegistrationValidation : undefined}
              onInputCapture={register ? () => setRegistrationHint(undefined) : undefined}
              onBlurCapture={register ? () => setRegistrationHint(undefined) : undefined}
              onKeyDown={
                register
                  ? (event) => {
                      if (event.key === 'Escape') setRegistrationHint(undefined)
                    }
                  : undefined
              }
            >
              <LoginCredentials
                mode={mode}
                step={loginStep}
                usernameValue={loginUsername}
                onBack={() => {
                  setRegistrationHint(undefined)
                  setRegisterConfirmVisible(false)
                  setError(undefined)
                  setLoginStep('username')
                }}
                busy={busy || auth.status === 'loading'}
                registrationValidationField={registrationHint?.field}
              >
                {register && (
                  <div className={styles.field}>
                    <label htmlFor="confirm-password">
                      {authText(($) => $.fields.confirmPassword)}
                    </label>
                    <div className={styles.registerPassword}>
                      <input
                        id="confirm-password"
                        name="confirmPassword"
                        type={registerConfirmVisible ? 'text' : 'password'}
                        placeholder={authText(($) => $.fields.confirmPasswordPlaceholder)}
                        autoComplete="new-password"
                        required={loginStep === 'password'}
                        disabled={busy || auth.status === 'loading' || loginStep !== 'password'}
                        minLength={8}
                        maxLength={64}
                        aria-invalid={fieldError || registrationHint?.field === 'confirm-password'}
                        aria-describedby={
                          fieldError
                            ? 'auth-feedback'
                            : registrationHint?.field === 'confirm-password'
                              ? 'registration-validation'
                              : undefined
                        }
                      />
                      <button
                        type="button"
                        className={styles.registerEye}
                        aria-label={
                          registerConfirmVisible
                            ? authText(($) => $.fields.hideConfirmPassword)
                            : authText(($) => $.fields.showConfirmPassword)
                        }
                        disabled={busy || auth.status === 'loading' || loginStep !== 'password'}
                        aria-pressed={registerConfirmVisible}
                        onClick={() => setRegisterConfirmVisible((current) => !current)}
                      >
                        <PasswordVisibilityIcon visible={registerConfirmVisible} />
                      </button>
                    </div>
                  </div>
                )}
              </LoginCredentials>
              <div id="auth-feedback" className={styles.feedback}>
                {fieldError && (
                  <p role="alert">
                    <ErrorText error={error} />
                  </p>
                )}
                {new URLSearchParams(location.search).has('passwordChanged') && (
                  <p className={styles.success} role="status">
                    {authText(($) => $.login.passwordChanged)}
                  </p>
                )}
              </div>
              {register ? (
                <div className={styles.loginStage} data-step={loginStep}>
                  <div className={styles.loginOauthStage} inert={loginStep !== 'username'}>
                    <LoginOptions
                      returnTo={destination(location.search)}
                      disabled={busy || auth.status === 'loading'}
                    />
                  </div>
                  <div className={styles.loginPasswordStage} inert={loginStep !== 'password'}>
                    <LoadingButton
                      className={styles.loginSubmit}
                      onPointerEnter={setLoginHoverOrigin}
                      onFocus={(event) => {
                        if (!event.currentTarget.matches(':focus-visible')) return
                        event.currentTarget.style.setProperty('--login-hover-x', '50%')
                        event.currentTarget.style.setProperty('--login-hover-y', '50%')
                      }}
                      busy={busy}
                      busyLabel={authText(($) => $.register.submitting)}
                      disabled={auth.status === 'loading' || loginStep !== 'password'}
                    >
                      <AuthSubmitContent label={authText(($) => $.register.submit)} />
                    </LoadingButton>
                  </div>
                </div>
              ) : (
                <div className={styles.loginStage} data-step={loginStep}>
                  <div className={styles.loginOauthStage} inert={loginStep !== 'username'}>
                    <LoginOptions
                      returnTo={destination(location.search)}
                      disabled={busy || auth.status === 'loading'}
                    />
                  </div>
                  <div className={styles.loginPasswordStage} inert={loginStep !== 'password'}>
                    <LoadingButton
                      className={styles.loginSubmit}
                      onPointerEnter={setLoginHoverOrigin}
                      onFocus={(event) => {
                        if (!event.currentTarget.matches(':focus-visible')) return
                        event.currentTarget.style.setProperty('--login-hover-x', '50%')
                        event.currentTarget.style.setProperty('--login-hover-y', '50%')
                      }}
                      busy={busy}
                      busyLabel={authText(($) => $.login.submitting)}
                      disabled={auth.status === 'loading' || loginStep !== 'password'}
                    >
                      <AuthSubmitContent label={authText(($) => $.login.submit)} />
                    </LoadingButton>
                    <div className={styles.loginRecoveryMotion}>
                      <button
                        type="button"
                        className={styles.passwordRecovery}
                        onClick={() =>
                          toast.show({
                            id: 'password-recovery-unavailable',
                            title: authText(($) => $.login.recoveryUnavailable),
                            tone: 'info',
                          })
                        }
                      >
                        {authText(($) => $.login.recovery)}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </form>
            {register && registrationHint && (
              <ValidationHint
                id="registration-validation"
                message={authText(($) => $.validation[registrationHint.reason])}
                anchor={registrationHint.anchor}
              />
            )}
            <p
              className={styles.switch}
              inert={loginStep === 'password'}
              aria-hidden={loginStep === 'password'}
            >
              <span>
                {register
                  ? authText(($) => $.register.switchPrompt)
                  : authText(($) => $.login.switchPrompt)}
              </span>
              <Link to={(register ? '/login' : '/register') + location.search}>
                {register
                  ? authText(($) => $.register.switchAction)
                  : authText(($) => $.login.switchAction)}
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
