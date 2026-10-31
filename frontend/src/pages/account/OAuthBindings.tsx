import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  getOAuthBindings,
  getOAuthProviders,
  startOAuth,
  unlinkOAuth,
  type OAuthBinding,
  type OAuthProvider,
} from './oauthApi'
import accountStyles from './AccountPage.module.css'
import styles from './OAuth.module.css'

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
  const [operation, setOperation] = useState<string>()
  const form = useRef<HTMLFormElement>(null)
  useErrorNotification('oauth-bindings', error)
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
  }, [username])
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
  async function unlink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!unlinking || operation || disabled) return
    const password = new FormData(event.currentTarget).get('password') as string
    setError(undefined)
    fieldErrors.clear()
    setOperation('unlink')
    onBusyChange(true)
    try {
      await unlinkOAuth(unlinking, username, password)
      form.current?.reset()
      setData(
        (previous) =>
          previous && {
            ...previous,
            bindings: previous.bindings.filter((binding) => binding.id !== unlinking.id),
          },
      )
      setUnlinking(undefined)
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
    <section className={accountStyles.section} aria-labelledby="oauth-bindings-title">
      <div className={accountStyles.sectionTitle}>
        <div>
          <h2 id="oauth-bindings-title">{t(($) => $.oauth.managementTitle)}</h2>
          <p>
            {passwordEnabled ? (
              t(($) => $.oauth.managementDescription)
            ) : (
              <LocalizedText ns="accountFeedback">
                {(text) => text(($) => $.passwordUnavailable)}
              </LocalizedText>
            )}
          </p>
        </div>
      </div>
      <div>
        {!data ? (
          !error && <ContentSkeleton label={t(($) => $.oauth.verifying)} />
        ) : (
          <>
            {rows.length === 0 && <p>{t(($) => $.oauth.noProviders)}</p>}
            {rows.length > 0 && (
              <div className={accountStyles.bindings}>
                {rows.map((row) => (
                  <div className={accountStyles.binding} key={row.provider}>
                    <div className={accountStyles.bindingSummary}>
                      <div className={accountStyles.bindingIdentity}>
                        <h3>{row.name}</h3>
                        <p>{row.binding?.displayName || t(($) => $.oauth.unbound)}</p>
                        {!row.available && <p>{t(($) => $.oauth.unavailable)}</p>}
                      </div>
                      <div className={accountStyles.bindingActions}>
                        {(passwordEnabled || row.binding) && row.available && (
                          <LoadingButton
                            busy={operation === row.provider}
                            busyLabel={t(($) => $.oauth.authorizing)}
                            disabled={disabled || !!operation || !!unlinking}
                            onClick={() => void authorize(row.provider)}
                          >
                            {!passwordEnabled
                              ? t(($) => $.oauth.initializePassword)
                              : row.binding
                                ? t(($) => $.oauth.startReplace)
                                : t(($) => $.oauth.startBind)}
                          </LoadingButton>
                        )}
                        {passwordEnabled && row.binding && (
                          <button
                            className={accountStyles.compact}
                            disabled={disabled || !!operation || !!unlinking}
                            onClick={() => {
                              setError(undefined)
                              setUnlinking(row.binding)
                            }}
                          >
                            {t(($) => $.oauth.unlink)}
                          </button>
                        )}
                      </div>
                    </div>
                    {unlinking && unlinking.id === row.binding?.id && (
                      <form
                        ref={form}
                        onInputCapture={fieldErrors.onInput}
                        onInvalidCapture={fieldErrors.onInvalid}
                        className={accountStyles.form + ' ' + accountStyles.unlinkForm}
                        onSubmit={(event) => void unlink(event)}
                      >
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
                          <FieldFeedback name="password" error={fieldErrors.fields.password} />
                        </div>
                        <div className={accountStyles.actions}>
                          <LoadingButton
                            busy={operation === 'unlink'}
                            busyLabel={t(($) => $.oauth.verifying)}
                            disabled={!!operation || disabled}
                            type="submit"
                          >
                            {t(($) => $.oauth.confirmUnlink)}
                          </LoadingButton>
                          <button
                            type="button"
                            className={accountStyles.compact}
                            disabled={!!operation}
                            onClick={() => {
                              form.current?.reset()
                              fieldErrors.clear()
                              setUnlinking(undefined)
                            }}
                          >
                            {t(($) => $.oauth.cancelUnlink)}
                          </button>
                        </div>
                      </form>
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
