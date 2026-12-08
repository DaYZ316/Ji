import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ConnectionsLoading } from './SettingsLoading'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import {
  getOAuthBindings,
  getOAuthProviders,
  type OAuthBinding,
  type OAuthProvider,
  startOAuth,
  unlinkOAuth,
} from './oauthApi'
import accountStyles from './AccountPage.module.css'
import styles from './OAuth.module.css'

const providerIcons: Record<string, string> = {
  github:
    'M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.29-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15A10.8 10.8 0 0 1 12 6.17c.96 0 1.92.13 2.82.38 2.15-1.46 3.1-1.15 3.1-1.15.61 1.55.23 2.69.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.1c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z',
  google:
    'M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02 6.1 6.1 0 0 1-9.48-5.1 6.1 6.1 0 0 1 10.4-4.32l2.9-2.9A10.1 10.1 0 0 0 1.9 12a10.1 10.1 0 0 0 10.1 10.1c5.83 0 9.6-4.1 9.6-9.87Z',
}

export function OAuthBindings({
  username,
  passwordEnabled,
  disabled,
  onBusyChange,
}: {
  username: string
  passwordEnabled: boolean
  disabled: boolean
  onBusyChange: (busy: boolean) => void
}) {
  const { t } = useTranslation('account')
  const toast = useToast()
  const fieldErrors = useFieldErrors(['password'])
  const [data, setData] = useState<{ providers: OAuthProvider[]; bindings: OAuthBinding[] }>()
  const [error, setError] = useState<ErrorDescription>()
  const [unlinking, setUnlinking] = useState<OAuthBinding>()
  const [closing, setClosing] = useState(false)
  const [operation, setOperation] = useState<string>()
  const [refreshRev, setRefreshRev] = useState(0)
  const busyRef = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const returnTarget = useRef<HTMLElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const afterClose = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    },
    [],
  )
  useErrorNotification('oauth-bindings', error)
  useEffect(() => {
    if (unlinking) passwordInput.current?.focus()
    else
      returnTarget.current
        ?.querySelector<HTMLButtonElement>(`.${accountStyles.unlinkButton}`)
        ?.focus()
  }, [unlinking])
  useEffect(() => {
    busyRef.current = !!unlinking || !!operation
  }, [unlinking, operation])
  useEffect(() => {
    const onRefresh = () => {
      if (!busyRef.current) setRefreshRev((value) => value + 1)
    }
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([getOAuthProviders(controller.signal), getOAuthBindings(controller.signal)])
      .then(([providers, bindings]) => {
        if (!controller.signal.aborted) setData({ providers, bindings })
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(describeError(failure))
      })
    return () => controller.abort()
  }, [username, refreshRev])

  async function authorize(provider: string) {
    if (operation || disabled) return
    setError(undefined)
    setOperation(provider)
    onBusyChange(true)
    try {
      const result = await startOAuth(provider, passwordEnabled ? 'BIND' : 'PASSWORD_SETUP')
      window.location.assign(result.authorizationUrl)
    } catch (failure) {
      setError(describeError(failure))
      setOperation(undefined)
      onBusyChange(false)
    }
  }

  function finishClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = null
    const finish = afterClose.current
    afterClose.current = null
    setClosing(false)
    setUnlinking(undefined)
    finish?.()
  }

  function closeUnlink(finish?: () => void) {
    form.current?.reset()
    fieldErrors.clear()
    afterClose.current = finish ?? null
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      finishClose()
      return
    }
    setClosing(true)
    closeTimer.current = setTimeout(finishClose, 600)
  }

  async function unlink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!unlinking || operation || disabled || closing) return
    const password = new FormData(event.currentTarget).get('password') as string
    setError(undefined)
    fieldErrors.clear()
    setOperation('unlink')
    onBusyChange(true)
    try {
      await unlinkOAuth(unlinking, username, password)
      closeUnlink(() =>
        setData(
          (previous) =>
            previous && {
              ...previous,
              bindings: previous.bindings.filter((binding) => binding.id !== unlinking.id),
            },
        ),
      )
      toast.show({
        id: 'oauth-unlinked',
        title: (
          <LocalizedText ns="accountFeedback">
            {(text) => text(($) => $.disconnected, { provider: unlinking.providerName })}
          </LocalizedText>
        ),
        tone: 'success',
      })
    } catch (failure) {
      setError(fieldErrors.accept(failure))
    } finally {
      setOperation(undefined)
      onBusyChange(false)
    }
  }

  const rows = data
    ? [
        ...data.providers.map((provider) => ({
          provider: provider.id,
          name: provider.displayName,
          available: true,
          binding: data.bindings.find((binding) => binding.provider === provider.id),
        })),
        ...data.bindings
          .filter((binding) => !data.providers.some((provider) => provider.id === binding.provider))
          .map((binding) => ({
            provider: binding.provider,
            name: binding.providerName,
            available: false,
            binding,
          })),
      ]
    : []
  return (
    <section
      className={accountStyles.settingsSection}
      aria-label={t(($) => $.oauth.managementTitle)}
    >
      <p className={accountStyles.sectionIntro}>
        {passwordEnabled ? (
          t(($) => $.oauth.managementDescription)
        ) : (
          <LocalizedText ns="accountFeedback">
            {(text) => text(($) => $.passwordUnavailable)}
          </LocalizedText>
        )}
      </p>
      <div>
        {!data ? (
          !error && <ConnectionsLoading />
        ) : (
          <>
            {rows.length === 0 && <p>{t(($) => $.oauth.noProviders)}</p>}
            {rows.length > 0 && (
              <div className={accountStyles.bindings}>
                {rows.map((row) => (
                  <div className={accountStyles.binding} key={row.provider}>
                    <div className={accountStyles.bindingSummary}>
                      <div className={accountStyles.bindingIdentity}>
                        <div className={accountStyles.bindingHeading}>
                          <span className={accountStyles.providerAvatar} aria-hidden="true">
                            {providerIcons[row.provider] ? (
                              <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d={providerIcons[row.provider]} />
                              </svg>
                            ) : (
                              row.name.charAt(0).toUpperCase()
                            )}
                          </span>
                          <h3>{row.name}</h3>
                          <p>{row.binding?.displayName || t(($) => $.oauth.unbound)}</p>
                        </div>
                        {!row.available && <p>{t(($) => $.oauth.unavailable)}</p>}
                      </div>
                      <div className={accountStyles.bindingActions}>
                        {row.available &&
                          ((passwordEnabled && !row.binding) ||
                            (!passwordEnabled && row.binding)) && (
                            <LoadingButton
                              className={accountStyles.bindingButton}
                              variant="secondary"
                              width="auto"
                              busy={operation === row.provider}
                              busyLabel={t(($) => $.oauth.authorizing)}
                              disabled={disabled || !!operation || !!unlinking}
                              onClick={() => void authorize(row.provider)}
                            >
                              {!passwordEnabled
                                ? t(($) => $.oauth.initializePassword)
                                : t(($) => $.oauth.startBind)}
                            </LoadingButton>
                          )}
                        {passwordEnabled && row.binding && (
                          <Button
                            className={`${accountStyles.bindingButton} ${accountStyles.unlinkButton}`}
                            variant="danger-soft"
                            width="auto"
                            motion="rise"
                            data-hidden={unlinking?.id === row.binding.id || undefined}
                            aria-hidden={unlinking?.id === row.binding.id || undefined}
                            tabIndex={unlinking?.id === row.binding.id ? -1 : undefined}
                            disabled={disabled || !!operation || !!unlinking}
                            onClick={(event) => {
                              setError(undefined)
                              returnTarget.current = event.currentTarget.closest<HTMLElement>(
                                `.${accountStyles.binding}`,
                              )
                              setUnlinking(row.binding)
                            }}
                          >
                            {t(($) => $.oauth.unlink)}
                          </Button>
                        )}
                      </div>
                    </div>
                    {unlinking && unlinking.id === row.binding?.id && (
                      <div
                        className={accountStyles.unlinkReveal}
                        data-closing={closing || undefined}
                        inert={closing}
                        aria-hidden={closing || undefined}
                        onAnimationEnd={(event) => {
                          if (closing && event.target === event.currentTarget) finishClose()
                        }}
                      >
                        <div className={accountStyles.unlinkContent}>
                          <form
                            ref={form}
                            onInputCapture={fieldErrors.onInput}
                            onInvalidCapture={fieldErrors.onInvalid}
                            className={accountStyles.form + ' ' + accountStyles.unlinkForm}
                            onSubmit={(event) => void unlink(event)}
                          >
                            <div className={accountStyles.unlinkFields}>
                              <div className={accountStyles.field}>
                                <FloatingField label={t(($) => $.oauth.username)}>
                                  <input
                                    id="oauth-unlink-username"
                                    autoComplete="username"
                                    value={username}
                                    readOnly
                                  />
                                </FloatingField>
                              </div>
                              <div className={accountStyles.field}>
                                <FloatingField label={t(($) => $.oauth.password)}>
                                  <input
                                    ref={passwordInput}
                                    id="oauth-unlink-password"
                                    {...fieldErrors.props('password')}
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    minLength={1}
                                    maxLength={128}
                                    disabled={!!operation || disabled}
                                  />
                                </FloatingField>
                                <FieldFeedback
                                  name="password"
                                  error={fieldErrors.fields.password}
                                />
                              </div>
                            </div>
                            <div
                              className={styles.confirmation}
                              role="group"
                              aria-labelledby="oauth-unlink-title"
                            >
                              <h3 id="oauth-unlink-title">{t(($) => $.oauth.unlinkTitle)}</h3>
                              <p>
                                {t(($) => $.oauth.unlinkNote, {
                                  provider: unlinking.providerName,
                                  name: unlinking.displayName,
                                })}
                              </p>
                            </div>
                            <div
                              className={`${accountStyles.actions} ${accountStyles.unlinkActions}`}
                            >
                              <LoadingButton
                                busy={operation === 'unlink'}
                                busyLabel={t(($) => $.oauth.verifying)}
                                disabled={!!operation || disabled}
                                type="submit"
                              >
                                {t(($) => $.oauth.confirmUnlink)}
                              </LoadingButton>
                              <Button
                                variant="secondary"
                                motion="rise"
                                disabled={!!operation}
                                onClick={() => {
                                  closeUnlink()
                                }}
                              >
                                {t(($) => $.oauth.cancelUnlink)}
                              </Button>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
