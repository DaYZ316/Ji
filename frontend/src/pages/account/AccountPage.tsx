import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { changePassword, describeError, logout } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { ErrorText } from '@/shared/ui/ErrorText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import { ProfileEditor } from './ProfileEditor'
import { OAuthBindings } from './OAuthBindings'
import styles from './AccountPage.module.css'

export function AccountPage() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const { data, error } = useAccountData()
  const { user } = useCurrentUser()
  const navigate = useNavigate()
  const toast = useToast()
  const [operation, setOperation] = useState<'profile' | 'password' | 'logout' | 'oauth' | null>(
    null,
  )
  const busy = operation !== null
  const [passwordOpen, setPasswordOpen] = useState(false)
  const passwordInput = useRef<HTMLInputElement>(null)
  const passwordToggle = useRef<HTMLButtonElement>(null)
  const [formError, setFormError] = useState<ErrorDescription>()
  const [logoutError, setLogoutError] = useState<ErrorDescription>()
  const fieldError = formError?.kind === 'local' && formError.key === 'passwordMismatch'
  const identity = user?.id === data?.user.id ? user : data?.user
  const displayName = identity?.nickname || identity?.username || ''
  useErrorNotification('password', fieldError ? undefined : formError, 'password')
  useErrorNotification('logout', logoutError, 'logout')
  useEffect(() => {
    if (passwordOpen) passwordInput.current?.focus()
  }, [passwordOpen])

  function closePassword() {
    setPasswordOpen(false)
    setFormError(undefined)
    toast.dismiss('password')
    passwordToggle.current?.focus()
  }

  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    toast.dismiss('password')
    setFormError(undefined)
    const values = new FormData(event.currentTarget)
    if (values.get('newPassword') !== values.get('confirmPassword')) {
      setFormError({ kind: 'local', key: 'passwordMismatch' })
      return
    }
    setOperation('password')
    try {
      await changePassword(
        values.get('currentPassword') as string,
        values.get('newPassword') as string,
      )
      await navigate('/login?passwordChanged=1', { replace: true })
    } catch (error) {
      setFormError(describeError(error))
    } finally {
      setOperation(null)
    }
  }

  async function exit() {
    if (busy) return
    toast.dismiss('logout')
    setOperation('logout')
    setLogoutError(undefined)
    try {
      await logout()
      await navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(describeError(error))
    } finally {
      setOperation(null)
    }
  }

  return (
    <Shell>
      <div className={styles.heading}>
        <h1>{accountText(($) => $.center.title)}</h1>
        <p>{accountText(($) => $.center.description)}</p>
      </div>
      <div className={styles.layout}>
        <aside className={styles.identity} aria-label={accountText(($) => $.center.identity)}>
          {!data ? (
            <LoadState error={error} />
          ) : (
            <>
              <div className={styles.identityHeading}>
                <span className={styles.avatar} aria-hidden="true">
                  {Array.from(displayName)[0]?.toUpperCase()}
                </span>
                <div className={styles.identityName}>
                  <h2>{displayName}</h2>
                  <p className={styles.username}>{data.user.username}</p>
                </div>
              </div>
              <dl className={styles.identityDetails}>
                <div>
                  <dt>{accountText(($) => $.center.role)}</dt>
                  <dd>
                    {data.user.role === 'ADMIN'
                      ? t(($) => $.header.admin)
                      : t(($) => $.header.user)}
                  </dd>
                </div>
                <div>
                  <dt>{accountText(($) => $.center.joined)}</dt>
                  <dd>{date(data.user.createdAt)}</dd>
                </div>
              </dl>
              <div className={styles.membership}>
                <p>{tierName[data.membership.tier]}</p>
                <Link to="/membership">{accountText(($) => $.center.membership)}</Link>
              </div>
              <details className={styles.accountDetails}>
                <summary>{accountText(($) => $.center.details)}</summary>
                <p>{accountText(($) => $.center.uuid)}</p>
                <p className={styles.uuid}>{data.user.id}</p>
              </details>
            </>
          )}
        </aside>
        <div className={styles.content}>
          {data && (
            <ProfileEditor
              disabled={busy}
              onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
            />
          )}
          {data && (
            <OAuthBindings
              username={data.user.username}
              passwordEnabled={data.user.passwordEnabled}
              disabled={busy}
              onBusyChange={(saving) => setOperation(saving ? 'oauth' : null)}
            />
          )}
          <section className={styles.section} aria-labelledby="security-title">
            <div className={styles.sectionTitle}>
              <div>
                <h2 id="security-title">{accountText(($) => $.center.security)}</h2>
                <p>
                  {data?.user.passwordEnabled === false
                    ? accountText(($) => $.oauth.passwordUnavailable)
                    : accountText(($) => $.center.passwordNote)}
                </p>
              </div>
            </div>
            {data?.user.passwordEnabled !== false && (
              <>
                <button
                  ref={passwordToggle}
                  id="password-toggle"
                  type="button"
                  className="secondary"
                  disabled={busy || !data}
                  aria-expanded={passwordOpen}
                  aria-controls="password-panel"
                  onClick={() => {
                    if (passwordOpen) closePassword()
                    else setPasswordOpen(true)
                  }}
                >
                  {t(($) => $.actions.changePassword)}
                </button>
                <div id="password-panel" className={styles.passwordPanel} hidden={!passwordOpen}>
                  {passwordOpen && (
                    <form className={styles.form} onSubmit={(event) => void password(event)}>
                      <fieldset className={styles.passwordFields} disabled={busy}>
                        <div className={styles.field}>
                          <label htmlFor="current-password">
                            {accountText(($) => $.center.currentPassword)}
                          </label>
                          <input
                            ref={passwordInput}
                            id="current-password"
                            type="password"
                            name="currentPassword"
                            autoComplete="current-password"
                            required
                            maxLength={128}
                          />
                        </div>
                        <div className={styles.field}>
                          <label htmlFor="new-password">
                            {accountText(($) => $.center.newPassword)}
                          </label>
                          <input
                            id="new-password"
                            type="password"
                            name="newPassword"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            maxLength={64}
                            aria-describedby="new-password-help"
                          />
                          <small id="new-password-help" className={styles.help}>
                            {accountText(($) => $.oauth.passwordRule)}
                          </small>
                        </div>
                        <div className={styles.field}>
                          <label htmlFor="confirm-new-password">
                            {accountText(($) => $.oauth.confirmPassword)}
                          </label>
                          <input
                            id="confirm-new-password"
                            type="password"
                            name="confirmPassword"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            maxLength={64}
                            aria-invalid={fieldError}
                            aria-describedby={fieldError ? 'password-feedback' : undefined}
                          />
                        </div>
                      </fieldset>
                      <div id="password-feedback" className={styles.feedback}>
                        {fieldError && (
                          <p role="alert">
                            <ErrorText error={formError} />
                          </p>
                        )}
                      </div>
                      <div className={styles.actions}>
                        <LoadingButton
                          type="submit"
                          busy={operation === 'password'}
                          disabled={busy}
                          busyLabel={t(($) => $.loading.changingPassword)}
                        >
                          {t(($) => $.actions.changePassword)}
                        </LoadingButton>
                        <button
                          id="password-cancel"
                          type="button"
                          className="secondary"
                          disabled={busy}
                          onClick={closePassword}
                        >
                          {accountText(($) => $.profile.cancel)}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </>
            )}
            <div className={styles.exit}>
              <LoadingButton
                className="secondary"
                busy={operation === 'logout'}
                disabled={busy}
                busyLabel={t(($) => $.loading.signingOut)}
                onClick={() => void exit()}
              >
                {t(($) => $.actions.logout)}
              </LoadingButton>
            </div>
          </section>
        </div>
      </div>
    </Shell>
  )
}
