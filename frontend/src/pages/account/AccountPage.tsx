import { AiSettings } from './AiSettings'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type ComponentProps, type FormEvent, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { changePassword, describeError, logout } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { Shell } from '@/shared/layout/Shell'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import shellStyles from '@/shared/layout/Shell.module.css'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useAccountData } from './useAccountData'
import { ConnectionsLoading, SecurityLoading, SettingsEntryLoading } from './SettingsLoading'
import { OAuthBindings } from './OAuthBindings'
import { AccountNavigation } from './AccountNavigation'
import { setTheme, usePreferences } from '@/shared/lib/preferences'
import { getLocale, setLocale } from '@/shared/i18n/i18n'
import { transitionLanguage } from '@/shared/ui/startup/transitionLanguage'
import styles from './AccountPage.module.css'
import welcomeStyles from './OAuth.module.css'
import workspace from './AccountWorkspace.module.css'

function ThemeChoice({ tooltip, ...props }: ComponentProps<'button'> & { tooltip: string }) {
  const hover = useCircleHover()
  return (
    <Tooltip content={tooltip}>
      <button
        {...props}
        {...hover}
        type="button"
        className={`${shellStyles.quietButton} ${shellStyles.themeButton} ${styles.preferenceChoice} ${styles.themeChoice}`}
      />
    </Tooltip>
  )
}

export function AccountPage() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const { t: aiText } = useTranslation('ai')
  const { data, error } = useAccountData()
  const navigate = useNavigate()
  const location = useLocation()
  const { theme } = usePreferences()
  const locale = getLocale()
  const toast = useToast()
  const [operation, setOperation] = useState<'password' | 'logout' | 'oauth' | 'ai' | null>(null)
  const busy = operation !== null
  const sections = ['appearance-title', 'security-title', 'connections', 'ai'] as const
  const current = sections.find((section) => location.hash === `#${section}`) ?? sections[0]
  const [entryLoading, setEntryLoading] = useState(() => typeof document !== 'undefined')
  const [connectionsVisited, setConnectionsVisited] = useState(
    () => typeof document === 'undefined' || location.hash === '#connections',
  )
  const connectionsIntro = !entryLoading && !connectionsVisited
  useEffect(() => {
    if (!connectionsIntro || current !== 'connections') return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => setConnectionsVisited(true), reduced ? 500 : 900)
    return () => clearTimeout(timer)
  }, [connectionsIntro, current])
  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const routeOverlay = document.querySelector<HTMLElement>('[data-route-transition]')
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new MutationObserver(() => start())

    function start() {
      if (timer || root.hasAttribute('data-startup') || (routeOverlay && !routeOverlay.hidden))
        return
      observer.disconnect()
      timer = setTimeout(() => setEntryLoading(false), 500)
    }

    observer.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    if (routeOverlay)
      observer.observe(routeOverlay, { attributes: true, attributeFilter: ['hidden'] })
    start()
    return () => {
      observer.disconnect()
      if (timer) clearTimeout(timer)
    }
  }, [])
  const tabList = useRef<HTMLDivElement>(null)
  const tabThumb = useRef<HTMLSpanElement>(null)
  const thumbAnimation = useRef<Animation | null>(null)
  const thumbTarget = useRef('')
  useEffect(() => {
    const list = tabList.current
    const thumb = tabThumb.current
    const selected = list?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
    if (!list || !thumb || !selected) return

    function place(animate: boolean) {
      if (!list || !thumb || !selected) return
      const listRect = list.getBoundingClientRect()
      const next = selected.getBoundingClientRect()
      const target = {
        left: next.left - listRect.left + list.scrollLeft,
        top: next.top - listRect.top + list.scrollTop,
        width: next.width,
        height: next.height,
      }
      const key = Object.values(target).join(',')
      if (thumbTarget.current === key) return
      const old = thumb.getBoundingClientRect()
      const start = {
        left: old.left - listRect.left + list.scrollLeft,
        top: old.top - listRect.top + list.scrollTop,
        width: old.width,
        height: old.height,
      }
      const ready = thumb.dataset.ready !== undefined
      const startClip = ready ? getComputedStyle(thumb).clipPath : 'inset(0 round 999px)'
      thumbAnimation.current?.cancel()
      thumbAnimation.current = null
      for (const [property, value] of Object.entries(target))
        thumb.style.setProperty(property, `${value}px`)
      thumbTarget.current = key
      thumb.dataset.ready = ''
      if (
        !animate ||
        !ready ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        typeof thumb.animate !== 'function'
      )
        return
      const line = 'inset(0 calc(100% - 4px) 0 0 round 4px)'
      const full = 'inset(0 round 999px)'
      const frame = (position: typeof target, clipPath: string, offset: number) => ({
        left: `${position.left}px`,
        top: `${position.top}px`,
        width: `${position.width}px`,
        height: `${position.height}px`,
        clipPath,
        offset,
      })
      thumbAnimation.current = thumb.animate(
        [
          frame(start, startClip === 'none' ? full : startClip, 0),
          frame(start, line, 0.33),
          frame(target, line, 0.67),
          frame(target, full, 1),
        ],
        {
          duration: 800,
          easing: getComputedStyle(list).getPropertyValue('--ease-out').trim() || 'ease-out',
        },
      )
    }

    place(true)
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place(false))
    observer?.observe(list)
    for (const button of list.querySelectorAll('button')) observer?.observe(button)
    return () => observer?.disconnect()
  }, [current])
  useEffect(
    () => () => {
      thumbAnimation.current?.cancel()
    },
    [],
  )

  function selectSection(section: (typeof sections)[number]) {
    if (!busy && section !== current) {
      if (entryLoading && section === 'connections') setConnectionsVisited(true)
      void navigate({ hash: `#${section}` }, { replace: true })
    }
  }

  const passwordInput = useRef<HTMLInputElement>(null)
  const passwordForm = useRef<HTMLFormElement>(null)
  const [formError, setFormError] = useState<ErrorDescription>()
  const passwordFields = useFieldErrors(['currentPassword', 'newPassword', 'confirmPassword'])
  const [logoutError, setLogoutError] = useState<ErrorDescription>()
  useErrorNotification('password', formError)
  useErrorNotification('logout', logoutError)

  function resetPassword() {
    passwordForm.current?.reset()
    setFormError(undefined)
    passwordFields.clear()
    toast.dismiss('password')
    passwordInput.current?.focus()
  }

  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    toast.dismiss('password')
    setFormError(undefined)
    passwordFields.clear()
    const values = new FormData(event.currentTarget)
    if (values.get('newPassword') !== values.get('confirmPassword')) {
      passwordFields.set('confirmPassword', { kind: 'local', key: 'passwordMismatch' })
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
      setFormError(passwordFields.accept(error))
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
    <Shell wide>
      <div className={`${workspace.heading} ${styles.pageHeading}`}>
        <div>
          <h1>{accountText(($) => $.settings.title)}</h1>
          <p>{accountText(($) => $.settings.description)}</p>
        </div>
        <AccountNavigation />
      </div>
      <div className={workspace.settingsLayout}>
        <div
          className={styles.tabs}
          ref={tabList}
          role="tablist"
          aria-label={accountText(($) => $.settings.title)}
        >
          <span className={styles.tabThumb} ref={tabThumb} aria-hidden="true" />
          {sections.map((section, index) => (
            <button
              key={section}
              type="button"
              role="tab"
              id={`tab-${section}`}
              aria-controls={`panel-${section}`}
              aria-selected={current === section}
              tabIndex={current === section ? 0 : -1}
              disabled={busy}
              onClick={() => selectSection(section)}
              onKeyDown={(event) => {
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? sections.length - 1
                      : event.key === 'ArrowRight' || event.key === 'ArrowDown'
                        ? (index + 1) % sections.length
                        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                          ? (index + sections.length - 1) % sections.length
                          : -1
                if (next < 0) return
                event.preventDefault()
                selectSection(sections[next])
                document.getElementById(`tab-${sections[next]}`)?.focus()
              }}
            >
              {index === 0
                ? accountText(($) => $.settings.appearance)
                : index === 1
                  ? accountText(($) => $.center.security)
                  : index === 2
                    ? accountText(($) => $.oauth.managementTitle)
                    : aiText(($) => $.title)}
            </button>
          ))}
        </div>
        {entryLoading && <SettingsEntryLoading section={current} />}
        <div className={styles.content} hidden={entryLoading}>
          <div
            role="tabpanel"
            id="panel-appearance-title"
            aria-labelledby="tab-appearance-title"
            className={styles.tabPanel}
            data-position={current === 'appearance-title' ? 'current' : 'before'}
            aria-hidden={current !== 'appearance-title'}
            inert={current !== 'appearance-title'}
          >
            <section
              id="appearance-title"
              className={styles.settingsSection}
              aria-labelledby="tab-appearance-title"
            >
              <p className={styles.sectionIntro}>{accountText(($) => $.settings.appearanceNote)}</p>
              <div className={`${workspace.preferenceRow} ${styles.preferenceRow}`}>
                <div>
                  <strong>{accountText(($) => $.settings.theme)}</strong>
                  <p>{accountText(($) => $.settings.themeNote)}</p>
                </div>
                <div
                  className={styles.choices}
                  role="group"
                  aria-label={accountText(($) => $.settings.theme)}
                >
                  {(['light', 'dark'] as const).map((value) => (
                    <ThemeChoice
                      key={value}
                      tooltip={
                        value === 'light'
                          ? accountText(($) => $.settings.light)
                          : accountText(($) => $.settings.dark)
                      }

                      aria-label={
                        value === 'light'
                          ? accountText(($) => $.settings.light)
                          : accountText(($) => $.settings.dark)
                      }
                      aria-pressed={theme === value}
                      onClick={(event) => setTheme(value, event.currentTarget)}
                    >
                      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
                        <g className={`${shellStyles.themePreview} ${styles.themeIcon}`}>
                          {value === 'light' ? (
                            <>
                              <path
                                className={shellStyles.sunCore}
                                d="M21.2 16c0 2.9-2.3 5.2-5.2 5.2s-5.2-2.3-5.2-5.2 2.3-5.2 5.2-5.2 5.2 2.3 5.2 5.2Z"
                              />
                              <g className={shellStyles.sunRays}>
                                {Array.from({ length: 8 }, (_, index) => (
                                  <path
                                    key={index}
                                    transform={`rotate(${index * 45} 16 16)`}
                                    d="M15.1 1.5c3.6 1.8 3.6 5.1 1.3 6.6-1.1.8-1.9 1.5-2.3 2.2-1.4-1.7-.5-3.4.7-5.1 1-1.5 1.4-2.6.3-3.7Z"
                                  />
                                ))}
                              </g>
                            </>
                          ) : (
                            <>
                              <path d="M18.2 2.4C10.3 2.7 3 9.3 3 17.2 3 24.6 8.9 30 16.3 30c5.9 0 11.3-3.4 13.7-10-2.5 3.5-5.9 5-9.9 5-6.7 0-10.2-4.8-9.9-10.9.3-5.2 3.7-9.2 8-11.7Z" />
                              <path
                                className={shellStyles.moonStar}
                                d="M23 6.5c.4 2.9 1.6 4.1 4.5 4.5-2.9.4-4.1 1.6-4.5 4.5-.4-2.9-1.6-4.1-4.5-4.5 2.9-.4 4.1-1.6 4.5-4.5Z"
                              />
                            </>
                          )}
                        </g>
                      </svg>
                    </ThemeChoice>
                  ))}
                </div>
              </div>
              <div className={`${workspace.preferenceRow} ${styles.preferenceRow}`}>
                <div>
                  <strong>{accountText(($) => $.settings.language)}</strong>
                  <p>{accountText(($) => $.settings.languageNote)}</p>
                </div>
                <div
                  className={styles.choices}
                  role="group"
                  aria-label={accountText(($) => $.settings.language)}
                >
                  {(['zh-CN', 'en'] as const).map((value) => (
                    <Tooltip
                      key={value}
                      content={
                        value === 'zh-CN' ? accountText(($) => $.settings.chinese) : 'English'
                      }
                    >
                      <Button
                        className={`${styles.preferenceChoice} ${styles.languageChoice}`}
                        aria-label={
                          value === 'zh-CN' ? accountText(($) => $.settings.chinese) : 'English'
                        }
                        aria-pressed={locale === value}
                        onClick={() => {
                          if (locale !== value) void transitionLanguage(() => setLocale(value))
                        }}
                      >
                        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
                          {value === 'zh-CN' ? (
                            <g transform="translate(6.5 1) translate(9.5 14.5) scale(1.12) translate(-9.5 -14.5)">
                              <path d="M7.4 3.6c3.3-.8 5 1 3.8 4.1l-3.3.6c.6-2.2.5-3.6-.5-4.7ZM1.8 7.8c4.4 1.3 10.7.7 15.6-1l-1.2 4c-5 1.3-9.4 1.4-13.5 0Z" />
                              <path d="m11.1 10.7 3.3-.9C13.8 17.8 9 23.5 1.8 25.6l1-3.5c5.3-2.8 7.6-6.7 8.3-11.4Z" />
                              <path d="m4 12.2 3.3.5c1.8 4 5.4 6.4 9.7 7l-2.2 3.9C8.8 21.7 5.3 17.7 4 12.2Z" />
                            </g>
                          ) : (
                            <path
                              transform="translate(-6 -4) translate(22 20) scale(1.08) translate(-22 -20)"
                              fillRule="evenodd"
                              d="m12.8 29.2.6-1.9c1.9-.3 2.8-1.8 3.8-3.9l6.3-13.1 2.8-.7 2.2 15.1c.3 1.8.8 2.5 2.8 2.9l-.5 1.7h-8.6l.5-1.9 1.9-.6-.4-3.9h-4.7L18 26.8l2.1.6-.5 1.9Zm8-9.3h3.1l-.7-5.1Z"
                            />
                          )}
                        </svg>
                      </Button>
                    </Tooltip>
                  ))}
                </div>
              </div>
            </section>
          </div>
          <div
            role="tabpanel"
            id="panel-security-title"
            aria-labelledby="tab-security-title"
            className={styles.tabPanel}
            data-position={
              current === 'security-title'
                ? 'current'
                : current === 'appearance-title'
                  ? 'after'
                  : 'before'
            }
            aria-hidden={current !== 'security-title'}
            inert={current !== 'security-title'}
          >
            <section
              id="security-title"
              className={`${styles.settingsSection} ${styles.securitySection}`}
              aria-labelledby="tab-security-title"
            >
              {!data && !error && <SecurityLoading />}
              {(data || error) && (
                <>
                  <div className={styles.securityHeading}>
                    <h2>{accountText(($) => $.settings.passwordTitle)}</h2>
                    <p>
                      {data?.user.passwordEnabled === false ? (
                        <LocalizedText ns="accountFeedback">
                          {(text) => text(($) => $.passwordUnavailable)}
                        </LocalizedText>
                      ) : (
                        accountText(($) => $.center.passwordNote)
                      )}
                    </p>
                  </div>
                  {data?.user.passwordEnabled === false && (
                    <button
                      type="button"
                      className={styles.compact}
                      onClick={() => selectSection('connections')}
                    >
                      {accountText(($) => $.oauth.managementTitle)} ↗
                    </button>
                  )}
                  {data?.user.passwordEnabled !== false && (
                    <>
                      <div className={styles.passwordPanel}>
                        <form
                          ref={passwordForm}
                          className={styles.form}
                          onInvalidCapture={passwordFields.onInvalid}
                          onInputCapture={passwordFields.onInput}
                          onSubmit={(event) => void password(event)}
                        >
                          <fieldset className={styles.passwordFields} disabled={busy || !data}>
                            <div className={styles.field}>
                              <FloatingField label={accountText(($) => $.center.currentPassword)}>
                                <input
                                  ref={passwordInput}
                                  id="current-password"
                                  type="password"
                                  {...passwordFields.props('currentPassword')}
                                  autoComplete="current-password"
                                  required
                                  maxLength={128}
                                />
                              </FloatingField>
                              <FieldFeedback
                                name="currentPassword"
                                error={passwordFields.fields.currentPassword}
                              />
                            </div>
                            <div className={styles.field}>
                              <FloatingField label={accountText(($) => $.center.newPassword)}>
                                <input
                                  id="new-password"
                                  type="password"
                                  {...passwordFields.props('newPassword')}
                                  autoComplete="new-password"
                                  required
                                  minLength={8}
                                  maxLength={64}
                                  aria-describedby={
                                    passwordFields.fields.newPassword
                                      ? 'field-error-newPassword new-password-help'
                                      : 'new-password-help'
                                  }
                                />
                              </FloatingField>
                              <FieldFeedback
                                name="newPassword"
                                error={passwordFields.fields.newPassword}
                              />
                            </div>
                            <div className={styles.field}>
                              <FloatingField label={accountText(($) => $.oauth.confirmPassword)}>
                                <input
                                  id="confirm-new-password"
                                  type="password"
                                  {...passwordFields.props('confirmPassword')}
                                  autoComplete="new-password"
                                  required
                                  minLength={8}
                                  maxLength={64}
                                />
                              </FloatingField>
                              <FieldFeedback
                                name="confirmPassword"
                                error={passwordFields.fields.confirmPassword}
                              />
                            </div>
                          </fieldset>
                          <small id="new-password-help" className={styles.passwordHelp}>
                            <LocalizedText ns="auth">
                              {(text) => text(($) => $.validation.registerPasswordFormat)}
                            </LocalizedText>
                          </small>
                          <div className={`${styles.actions} ${styles.passwordActions}`}>
                            <button
                              id="password-cancel"
                              type="button"
                              className={styles.compact}
                              disabled={busy}
                              onClick={resetPassword}
                            >
                              {t(($) => $.actions.reset)}
                            </button>
                            <LoadingButton
                              className={welcomeStyles.submitButton}
                              type="submit"
                              busy={operation === 'password'}
                              disabled={busy || !data}
                              busyLabel={t(($) => $.loading.changingPassword)}
                              onPointerEnter={(event) => {
                                const rect = event.currentTarget.getBoundingClientRect()
                                event.currentTarget.style.setProperty(
                                  '--submit-hover-x',
                                  `${event.clientX - rect.left}px`,
                                )
                                event.currentTarget.style.setProperty(
                                  '--submit-hover-y',
                                  `${event.clientY - rect.top}px`,
                                )
                              }}
                              onFocus={(event) => {
                                event.currentTarget.style.setProperty('--submit-hover-x', '50%')
                                event.currentTarget.style.setProperty('--submit-hover-y', '50%')
                              }}
                            >
                              {t(($) => $.actions.changePassword)}
                            </LoadingButton>
                          </div>
                        </form>
                      </div>
                    </>
                  )}
                  <div className={styles.exit}>
                    <div className={styles.sessionCopy}>
                      <h2>{accountText(($) => $.settings.sessionTitle)}</h2>
                      <p>{accountText(($) => $.settings.logoutNote)}</p>
                    </div>
                    <LoadingButton
                      className={`${styles.compact} ${styles.logoutButton}`}
                      busy={operation === 'logout'}
                      disabled={busy}
                      busyLabel={t(($) => $.loading.signingOut)}
                      onClick={() => void exit()}
                    >
                      {t(($) => $.actions.logout)}
                    </LoadingButton>
                  </div>
                </>
              )}
            </section>
          </div>
          <div
            role="tabpanel"
            id="panel-connections"
            aria-labelledby="tab-connections"
            className={styles.tabPanel}
            data-position={current === 'connections' ? 'current' : 'after'}
            aria-hidden={current !== 'connections'}
            inert={current !== 'connections'}
          >
            {connectionsIntro && <SettingsEntryLoading section="connections" />}
            <div hidden={connectionsIntro}>
              {!data && !error && (
                <section className={styles.settingsSection} aria-labelledby="tab-connections">
                  <p className={styles.sectionIntro}>
                    {accountText(($) => $.oauth.managementDescription)}
                  </p>
                  <ConnectionsLoading />
                </section>
              )}
              {data && (
                <OAuthBindings
                  username={data.user.username}
                  passwordEnabled={data.user.passwordEnabled}
                  disabled={busy}
                  onBusyChange={(saving) => setOperation(saving ? 'oauth' : null)}
                />
              )}
            </div>
          </div>
          <div
            role="tabpanel"
            id="panel-ai"
            aria-labelledby="tab-ai"
            className={styles.tabPanel}
            data-position={current === 'ai' ? 'current' : 'after'}
            aria-hidden={current !== 'ai'}
            inert={current !== 'ai'}
          >
            {current === 'ai' && (
              <AiSettings onBusyChange={(saving) => setOperation(saving ? 'ai' : null)} />
            )}
          </div>
        </div>
      </div>
    </Shell>
  )
}
