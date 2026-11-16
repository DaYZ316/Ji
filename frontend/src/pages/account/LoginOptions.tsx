import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { Trans, useTranslation } from 'react-i18next'
import { useState } from 'react'
import { describeError, startOAuthLogin } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import styles from './Account.module.css'

const providers: { name: string; path: string; oauthProvider?: string }[] = [
  {
    name: 'GitHub',
    oauthProvider: 'github',
    path: 'M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.29-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15A10.8 10.8 0 0 1 12 6.17c.96 0 1.92.13 2.82.38 2.15-1.46 3.1-1.15 3.1-1.15.61 1.55.23 2.69.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.1c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z',
  },
  {
    name: 'Google',
    oauthProvider: 'google',
    path: 'M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02 6.1 6.1 0 0 1-9.48-5.1 6.1 6.1 0 0 1 10.4-4.32l2.9-2.9A10.1 10.1 0 0 0 1.9 12a10.1 10.1 0 0 0 10.1 10.1c5.83 0 9.6-4.1 9.6-9.87Z',
  },
  {
    name: 'WeChat',
    path: 'M9 3C4.58 3 1 5.91 1 9.5c0 2.05 1.16 3.88 2.97 5.07L3.2 17l2.85-1.43c.94.28 1.93.43 2.95.43l.6-.02A6.8 6.8 0 0 1 9 13.2c0-3.55 3.43-6.43 7.67-6.43C15.39 4.55 12.44 3 9 3ZM23 13.2c0-2.87-2.84-5.2-6.33-5.2s-6.34 2.33-6.34 5.2 2.84 5.2 6.34 5.2c.82 0 1.61-.13 2.35-.36L21.3 19l-.61-1.94A5.02 5.02 0 0 0 23 13.2Z',
  },
]

export function LoginOptions({ returnTo, disabled }: { returnTo: string; disabled: boolean }) {
  const { t } = useTranslation('auth')
  const toast = useToast()
  const [busyProvider, setBusyProvider] = useState<string>()
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('oauth-login', error)

  async function loginOAuth(provider: string) {
    if (busyProvider || disabled) return
    setError(undefined)
    setBusyProvider(provider)
    try {
      const { authorizationUrl } = await startOAuthLogin(provider, returnTo)
      window.location.assign(authorizationUrl)
    } catch (error) {
      setError(describeError(error))
      setBusyProvider(undefined)
    }
  }

  return (
    <div>
      <div className={styles.loginDivider}>{t(($) => $.providers.divider)}</div>
      <div className={styles.providerButtons} role="group" aria-label={t(($) => $.providers.label)}>
        {providers.map(({ name, path, oauthProvider }) => {
          const provider = name === 'WeChat' ? t(($) => $.providers.wechat) : name
          return (
            <button
              key={name}
              type="button"
              className={styles.providerButton}
              disabled={!!busyProvider || disabled}
              aria-busy={!!oauthProvider && busyProvider === oauthProvider}
              aria-label={t(($) => $.providers.continueWith, { provider })}
              onClick={() => {
                if (oauthProvider) {
                  void loginOAuth(oauthProvider)
                  return
                }
                toast.show({
                  id: 'oauth-unavailable',
                  title: (
                    <LocalizedText ns="auth">
                      {(text) =>
                        text(($) => $.providers.unavailable, {
                          provider: name === 'WeChat' ? text(($) => $.providers.wechat) : name,
                        })
                      }
                    </LocalizedText>
                  ),
                  tone: 'info',
                })
              }}
            >
              <span className={styles.providerLogo} aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d={path} />
                  {name === 'WeChat' && (
                    <g className={styles.providerEyes}>
                      <circle cx="6.3" cy="7.5" r=".9" />
                      <circle cx="11.7" cy="7.5" r=".9" />
                      <circle cx="14.4" cy="11.8" r=".75" />
                      <circle cx="18.8" cy="11.8" r=".75" />
                    </g>
                  )}
                </svg>
              </span>
              <span className={styles.providerLabel} aria-hidden="true">
                <Trans
                  ns="auth"
                  i18nKey={($) => $.providers.continueWithLabel}
                  values={{ provider }}
                  components={{ provider: <span /> }}
                />
              </span>
              <span className={styles.providerName} aria-hidden="true">
                {name}
              </span>
              {oauthProvider && busyProvider === oauthProvider && (
                <span className={styles.providerLoading} aria-hidden="true">
                  <PageTransitionDots size="button" count={3} />
                </span>
              )}
              <span className={styles.providerArrow} aria-hidden="true">
                <ArrowIcon direction="right" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 12h16m-6-6 6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </ArrowIcon>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
