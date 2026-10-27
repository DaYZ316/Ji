import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  bindOAuth,
  cancelOAuth,
  getOAuthPending,
  registerOAuth,
  setupOAuthPassword,
  type OAuthPending,
  type OAuthReplacement,
} from './oauthApi'
import accountStyles from './Account.module.css'
import styles from './OAuth.module.css'

export function OAuthCompletePage() {
  const { t } = useTranslation('account')
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState<OAuthPending>()
  const [mode, setMode] = useState<'bind' | 'register'>()
  const [replacement, setReplacement] = useState<OAuthReplacement>()
  const [error, setError] = useState<ErrorDescription>()
  const [terminal, setTerminal] = useState(false)
  const [busy, setBusy] = useState<'save' | 'cancel'>()
  const [mismatch, setMismatch] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const loaded = useRef(false)
  const result = new URLSearchParams(location.search).get('result')
  useErrorNotification('oauth-completion', error, 'account')
  useEffect(() => {
    if (!result) return
    const reason =
      result === 'cancelled' ||
      result === 'expired' ||
      result === 'context_changed' ||
      result === 'in_use'
        ? result
        : 'failed'
    toast.show({
      id: 'oauth-callback',
      title: <span lang="zh-CN">{t(($) => $.oauth.callback[reason])}</span>,
      tone: 'error',
    })
  }, [result, t, toast])
  useEffect(() => {
    if (auth.status === 'loading' || result || loaded.current) return
    const controller = new AbortController()
    getOAuthPending(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        loaded.current = true
        setPending(value)
        if (value.purpose === 'BIND') setMode('bind')
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(describeError(failure))
          setTerminal(true)
        }
      })
    return () => controller.abort()
  }, [auth.status, result])
  function fail(failure: unknown) {
    setError(describeError(failure))
    if (
      failure instanceof ApiError &&
      [
        'OAUTH_FLOW_EXPIRED',
        'OAUTH_CONTEXT_CHANGED',
        'OAUTH_BINDING_CHANGED',
        'OAUTH_IDENTITY_IN_USE',
        'SESSION_CHANGED',
        'UNAUTHENTICATED',
      ].includes(failure.code || '')
    ) {
      form.current?.reset()
      setReplacement(undefined)
      setTerminal(true)
    }
  }
  async function cancel() {
    if (busy) return
    setBusy('cancel')
    setError(undefined)
    form.current?.reset()
    try {
      await cancelOAuth()
      await navigate(auth.status === 'ready' ? '/account' : '/login', { replace: true })
    } catch (failure) {
      fail(failure)
    } finally {
      setBusy(undefined)
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending || busy) return
    const values = new FormData(event.currentTarget)
    const username = values.get('username') as string
    const password = values.get('password') as string
    const setup = pending.purpose === 'PASSWORD_SETUP'
    if ((mode === 'register' || setup) && password !== values.get('confirmPassword')) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    setError(undefined)
    setBusy('save')
    try {
      if (setup) {
        await setupOAuthPassword(password)
        form.current?.reset()
        toast.show({ id: 'oauth-saved', title: t(($) => $.oauth.passwordSaved), tone: 'success' })
        await navigate('/account', { replace: true })
      } else {
        const outcome =
          mode === 'register'
            ? await registerOAuth(username, password)
            : await bindOAuth(username, password, replacement?.existing.id)
        if (outcome.replacement) {
          setReplacement(outcome.replacement)
          return
        }
        form.current?.reset()
        toast.show({ id: 'oauth-saved', title: t(($) => $.oauth.bindingSaved), tone: 'success' })
        await navigate(outcome.returnTo || '/home', { replace: true })
      }
    } catch (failure) {
      fail(failure)
    } finally {
      setBusy(undefined)
    }
  }
  const setup = pending?.purpose === 'PASSWORD_SETUP'
  const registering = mode === 'register'
  return (
    <Shell>
      <section className={styles.complete} aria-labelledby="oauth-title">
        <div className={styles.heading}>
          <h1 id="oauth-title">
            {setup ? t(($) => $.oauth.newPassword) : t(($) => $.oauth.title)}
          </h1>
          {pending && !setup && (
            <p>
              {t(($) => $.oauth.description, {
                provider: pending.providerName,
                name: pending.displayName,
              })}
            </p>
          )}
        </div>
        {result || terminal ? (
          <Link to={auth.status === 'ready' ? '/account' : '/login'}>
            {auth.status === 'ready' ? t(($) => $.oauth.backAccount) : t(($) => $.oauth.backLogin)}
          </Link>
        ) : !pending ? (
          <LoadingState label={t(($) => $.oauth.verifying)} />
        ) : (
          <>
            {!mode && !setup ? (
              <div className={styles.choices}>
                <button onClick={() => setMode('bind')} disabled={!!busy}>
                  {t(($) => $.oauth.bindExisting)}
                </button>
                {pending.username === null && (
                  <button
                    className="secondary"
                    onClick={() => setMode('register')}
                    disabled={!!busy}
                  >
                    {t(($) => $.oauth.registerAndBind)}
                  </button>
                )}
              </div>
            ) : (
              <form
                ref={form}
                className={accountStyles.form}
                onSubmit={(event) => void save(event)}
                onInput={() => setMismatch(false)}
              >
                {setup && <p>{t(($) => $.oauth.passwordSetupNote)}</p>}
                {replacement && (
                  <div
                    className={styles.confirmation}
                    role="group"
                    aria-labelledby="oauth-replacement-title"
                  >
                    <h2 id="oauth-replacement-title">{t(($) => $.oauth.replacementTitle)}</h2>
                    <p>
                      {t(($) => $.oauth.replacementAccount, { username: replacement.username })}
                    </p>
                    <p>
                      {t(($) => $.oauth.replacementOld, {
                        provider: pending.providerName,
                        name: replacement.existing.displayName,
                      })}
                    </p>
                    <p>
                      {t(($) => $.oauth.replacementNew, {
                        provider: pending.providerName,
                        name: replacement.incomingDisplayName,
                      })}
                    </p>
                    <p>{t(($) => $.oauth.replacementNote)}</p>
                  </div>
                )}
                <div className={accountStyles.field}>
                  <label htmlFor="oauth-username">{t(($) => $.oauth.username)}</label>
                  <input
                    id="oauth-username"
                    name="username"
                    autoComplete="username"
                    required
                    pattern={registering ? '[A-Za-z0-9_]{6,32}' : '[A-Za-z0-9_]{3,32}'}
                    maxLength={32}
                    defaultValue={pending.username || ''}
                    readOnly={setup || pending.username !== null || !!replacement}
                    disabled={!!busy}
                  />
                </div>
                <div className={accountStyles.field}>
                  <label htmlFor="oauth-password">
                    {setup ? t(($) => $.oauth.newPassword) : t(($) => $.oauth.password)}
                  </label>
                  <input
                    id="oauth-password"
                    name="password"
                    type="password"
                    autoComplete={registering || setup ? 'new-password' : 'current-password'}
                    required
                    minLength={registering || setup ? 8 : 1}
                    maxLength={registering || setup ? 64 : 128}
                    readOnly={!!replacement}
                    disabled={!!busy}
                  />
                  {(registering || setup) && <small>{t(($) => $.oauth.passwordRule)}</small>}
                </div>
                {(registering || setup) && (
                  <div className={accountStyles.field}>
                    <label htmlFor="oauth-confirm">{t(($) => $.oauth.confirmPassword)}</label>
                    <input
                      id="oauth-confirm"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={64}
                      disabled={!!busy}
                      aria-invalid={mismatch}
                      aria-describedby={mismatch ? 'oauth-password-mismatch' : undefined}
                    />
                  </div>
                )}
                {mismatch && (
                  <p role="alert" id="oauth-password-mismatch">
                    {t(($) => $.oauth.mismatch)}
                  </p>
                )}
                <LoadingButton
                  type="submit"
                  busy={busy === 'save'}
                  disabled={!!busy}
                  busyLabel={t(($) => $.oauth.verifying)}
                >
                  {replacement
                    ? t(($) => $.oauth.confirmReplacement)
                    : setup
                      ? t(($) => $.oauth.setupPassword)
                      : registering
                        ? t(($) => $.oauth.submitRegistration)
                        : t(($) => $.oauth.bind)}
                </LoadingButton>
                {replacement ? (
                  <button
                    type="button"
                    className="secondary"
                    disabled={!!busy}
                    onClick={() => {
                      form.current?.reset()
                      setReplacement(undefined)
                    }}
                  >
                    {t(($) => $.oauth.keepExisting)}
                  </button>
                ) : (
                  pending.purpose === 'LOGIN' && (
                    <button
                      type="button"
                      className="secondary"
                      disabled={!!busy}
                      onClick={() => {
                        form.current?.reset()
                        setMode(undefined)
                        setMismatch(false)
                      }}
                    >
                      {t(($) => $.oauth.back)}
                    </button>
                  )
                )}
              </form>
            )}
            <div className={styles.actions}>
              <LoadingButton
                className="secondary"
                busy={busy === 'cancel'}
                busyLabel={t(($) => $.oauth.cancelling)}
                disabled={!!busy}
                onClick={() => void cancel()}
              >
                {t(($) => $.oauth.cancel)}
              </LoadingButton>
            </div>
          </>
        )}
      </section>
    </Shell>
  )
}
