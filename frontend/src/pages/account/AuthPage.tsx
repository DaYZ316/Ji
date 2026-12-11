import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { FloatingField } from '@/shared/ui/FloatingField'
import { transitionNavigation } from '@/shared/ui/startup/transitionNavigation'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import type { ErrorDescription } from '@/shared/api/errors'
import { ApiError } from '@/shared/api/errors'
import { type FormEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useBackClick } from '@/shared/lib/backNavigation'
import { announceGithubLogin, authenticate } from '@/shared/api/client'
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
import { TextButton } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useTranslation } from 'react-i18next'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'

function destination(search: string) {
  const value = new URLSearchParams(search).get('returnTo')
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value))
    return '/home'
  try {
    const url = new URL(value, 'https://ji.invalid')
    const path = decodeURIComponent(url.pathname)
    if (
      url.origin !== 'https://ji.invalid' ||
      path.startsWith('//') ||
      path.includes('\\') ||
      /[\r\n]/.test(path) ||
      /^\/(login|register|oauth|welcome|api)([/?#]|$)/i.test(path)
    )
      return '/home'
    return url.pathname + url.search + url.hash
  } catch {
    return '/home'
  }
}

function setLoginHoverOrigin(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const rect = button.getBoundingClientRect()
  button.style.setProperty('--login-hover-x', `${event.clientX - rect.left}px`)
  button.style.setProperty('--login-hover-y', `${event.clientY - rect.top}px`)
}

function AuthSubmitContent({ label }: { label: string }) {
  return (
    <ArrowButtonContent
      direction="right"
      label={label}
      className={styles.loginSubmitBody}
      iconClassName={styles.loginSubmitArrow}
    />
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
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const loggedOut = Boolean((location.state as { loggedOut?: boolean } | null)?.loggedOut)
  const handleBackClick = useBackClick({ enabled: !loggedOut })
  const storyReveal = useReveal<HTMLElement>()
  const panelReveal = useReveal<HTMLElement>()
  const [error, setError] = useState<ErrorDescription>()
  const fieldErrors = useFieldErrors(
    mode === 'register' ? ['username', 'password', 'confirmPassword'] : ['username', 'password'],
  )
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
  const handledPasswordChange = useRef(false)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.has('passwordChanged') || handledPasswordChange.current) return
    handledPasswordChange.current = true
    toast.show({
      id: 'password-changed',
      tone: 'success',
      title: (
        <LocalizedText ns="auth">{(text) => text(($) => $.login.passwordChanged)}</LocalizedText>
      ),
    })
    params.delete('passwordChanged')
    void navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }, [location.pathname, location.search, navigate, toast])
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
      title: (
        <LocalizedText ns="accountFeedback">
          {(text) =>
            reason === 'cancelled'
              ? text(($) => $.cancelled)
              : reason === 'invalid_state'
                ? text(($) => $.expired)
                : reason === 'disabled'
                  ? text(($) => $.disabled)
                  : text(($) => $.loginFailed, { provider: 'GitHub' })
          }
        </LocalizedText>
      ),
      tone: reason === 'cancelled' ? 'info' : reason === 'invalid_state' ? 'warning' : 'error',
    })
    params.delete('oauth')
    void navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }, [auth.status, location.pathname, location.search, navigate, toast])
  const register = mode === 'register'
  useErrorNotification('authenticate', error)
  if (auth.status === 'ready' && !busy)
    return <Navigate to={destination(location.search)} replace />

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
    fieldErrors.clear()
    toast.dismiss('authenticate')
    setError(undefined)
    const values = new FormData(event.currentTarget)
    const password = values.get('password') as string
    if (register && password !== values.get('confirmPassword')) {
      fieldErrors.set('confirmPassword', { kind: 'local', key: 'passwordMismatch' })
      return
    }
    setBusy(true)
    try {
      await authenticate(mode, values.get('username') as string, password)
      if (register) {
        await transitionNavigation(() =>
          navigate(
            '/welcome?step=identity&returnTo=' + encodeURIComponent(destination(location.search)),
            { replace: true },
          ),
        )
      } else {
        await transitionNavigation(() => navigate(destination(location.search), { replace: true }))
      }
    } catch (error) {
      setError(fieldErrors.accept(error))
      if (error instanceof ApiError && (error.code === 'USERNAME_TAKEN' || error.fields?.username))
        setLoginStep('username')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell fullWidth footer={false} contentLang={getLocale()} disablePullToRefresh>
      <div className={`${styles.auth} ${register ? styles.registerPage : ''}`}>
        {!register && (
          <section
            ref={storyReveal}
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
        <section ref={panelReveal} className={styles.authPanel} aria-labelledby="auth-title">
          <Link
            className={styles.back}
            to="/"
            onClick={handleBackClick}
            data-navigate-back={loggedOut ? undefined : ''}
            data-touch-hover-action=""
          >
            <ArrowButtonContent
              label={authText(($) => $.backHome)}
              direction="left"
              iconClassName={styles.backArrow}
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
            </ArrowButtonContent>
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
            <ol
              className={styles.stepRail}
              data-step={loginStep}
              aria-label={authText(($) => $.steps.label)}
            >
              <li aria-current={loginStep === 'username' ? 'step' : undefined}>
                {authText(($) => $.fields.username)}
              </li>
              <li aria-current={loginStep === 'password' ? 'step' : undefined}>
                {authText(($) => $.fields.password)}
              </li>
            </ol>
            <form
              className={styles.form}
              onSubmit={(event) => void submit(event)}
              onInvalidCapture={register ? showRegistrationValidation : undefined}
              onInputCapture={(event) => {
                fieldErrors.onInput(event)
                setRegistrationHint(undefined)
              }}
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
                serverFields={fieldErrors.fields}
              >
                {register && (
                  <div className={styles.field}>
                    <div className={styles.registerPassword}>
                      <FloatingField label={authText(($) => $.fields.confirmPassword)}>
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
                          aria-invalid={
                            !!fieldErrors.fields.confirmPassword ||
                            registrationHint?.field === 'confirm-password'
                          }
                          aria-describedby={
                            registrationHint?.field === 'confirm-password'
                              ? 'registration-validation'
                              : fieldErrors.fields.confirmPassword
                                ? 'field-error-confirmPassword'
                                : undefined
                          }
                        />
                      </FloatingField>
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
              <FieldFeedback name="confirmPassword" error={fieldErrors.fields.confirmPassword} />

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
                      width="full"
                      onPointerDown={setLoginHoverOrigin}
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
                      width="full"
                      onPointerDown={setLoginHoverOrigin}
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
                      <TextButton
                        onClick={() =>
                          toast.show({
                            id: 'password-recovery-unavailable',
                            title: (
                              <LocalizedText ns="auth">
                                {(text) => text(($) => $.login.recoveryUnavailable)}
                              </LocalizedText>
                            ),
                            description: (
                              <LocalizedText ns="auth">
                                {(text) => text(($) => $.login.recoveryUnavailableDetail)}
                              </LocalizedText>
                            ),
                            tone: 'info',
                          })
                        }
                      >
                        {authText(($) => $.login.recovery)}
                      </TextButton>
                    </div>
                  </div>
                </div>
              )}
            </form>
            {register && (
              <ValidationHint
                id="registration-validation"
                message={
                  registrationHint
                    ? authText(($) => $.validation[registrationHint.reason])
                    : undefined
                }
                anchor={registrationHint?.anchor}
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
        </section>
      </div>
    </Shell>
  )
}
