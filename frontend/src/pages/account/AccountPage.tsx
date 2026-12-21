import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { AiSettings } from './AiSettings'
import { TrainingSoundSettings } from './TrainingSoundSettings'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import {
  type ComponentProps,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { changePassword, describeError, exportAccountData, logout } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { DeleteAccountDialog } from './DeleteAccountDialog'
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
import {
  checkAppUpdate,
  getAppVersionInfo,
  isUpdateAvailableStatus,
  openAppUpdateSheet,
  useAppUpdate,
} from '@/shared/lib/appUpdate'
import { getLocale, setLocale } from '@/shared/i18n/i18n'
import { transitionLanguage } from '@/shared/ui/startup/transitionLanguage'
import styles from './AccountPage.module.css'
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
  const { t: authText } = useTranslation('auth')
  const { t: aiText } = useTranslation('ai')
  const { t: feedbackText } = useTranslation('accountFeedback')
  const { data, error } = useAccountData()
  const navigate = useNavigate()
  const location = useLocation()
  const { theme } = usePreferences()
  const appUpdate = useAppUpdate()
  const appVersionInfo = appUpdate.supported ? getAppVersionInfo() : null
  const updateAvailable = isUpdateAvailableStatus(appUpdate.state?.status)
  const locale = getLocale()
  const toast = useToast()
  const [operation, setOperation] = useState<
    'password' | 'logout' | 'export' | 'oauth' | 'ai' | 'training-sound' | null
  >(null)
  const handleTrainingSoundBusy = useCallback(
    (saving: boolean) => {
      setOperation((prev) => (saving ? 'training-sound' : prev === 'training-sound' ? null : prev))
    },
    [setOperation],
  )
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const busy = operation !== null
  const sections = [
    'appearance-title',
    'training-sound',
    'security-title',
    'connections',
    'ai',
  ] as const
  const current = sections.find((section) => location.hash === `#${section}`) ?? sections[0]
  const currentIndex = sections.indexOf(current)
  const panelPosition = (index: number) =>
    index < currentIndex ? 'before' : index > currentIndex ? 'after' : 'current'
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
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new MutationObserver(() => start())

    function start() {
      if (timer || root.hasAttribute('data-startup') || root.hasAttribute('data-route-transition'))
        return
      observer.disconnect()
      timer = setTimeout(() => setEntryLoading(false), 500)
    }

    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-startup', 'data-route-transition'],
    })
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
  const [exportError, setExportError] = useState<ErrorDescription>()
  useErrorNotification('password', formError)
  useErrorNotification('logout', logoutError)
  useErrorNotification('export', exportError)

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
      await navigate('/login?passwordChanged=1', { replace: true, state: { loggedOut: true } })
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
      await navigate('/login', { replace: true, state: { loggedOut: true } })
    } catch (error) {
      setLogoutError(describeError(error))
    } finally {
      setOperation(null)
    }
  }

  async function handleExportData() {
    if (busy) return
    toast.dismiss('export')
    setOperation('export')
    setExportError(undefined)
    try {
      const filename = await exportAccountData()
      toast.show({
        id: 'account-exported',
        title: feedbackText(($) => $.accountExported, { filename }),
        tone: 'success',
      })
    } catch (error) {
      setExportError(describeError(error))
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
          data-scrollbar="hidden"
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
              {section === 'appearance-title'
                ? accountText(($) => $.settings.appearance)
                : section === 'training-sound'
                  ? accountText(($) => $.settings.trainingSound)
                  : section === 'security-title'
                    ? accountText(($) => $.center.security)
                    : section === 'connections'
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
            data-position={panelPosition(0)}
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
                        shape="circle"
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
              {appUpdate.supported && appVersionInfo && (
                <div className={`${workspace.preferenceRow} ${styles.preferenceRow}`}>
                  <div>
                    <div className={styles.versionHeading}>
                      <strong>{accountText(($) => $.settings.appVersion)}</strong>
                      {updateAvailable && appUpdate.state?.latestVersion && (
                        <span className={styles.versionBadge}>
                          {accountText(($) => $.settings.newVersionBadge, {
                            version: appUpdate.state.latestVersion,
                          })}
                        </span>
                      )}
                    </div>
                    <p>
                      {accountText(($) => $.settings.appVersionNote, {
                        version: appVersionInfo.versionName,
                      })}
                    </p>
                  </div>
                  <div className={styles.versionAction}>
                    {updateAvailable ? (
                      <Button
                        variant="accent"
                        size="sm"
                        width="compact"
                        onClick={openAppUpdateSheet}
                      >
                        {accountText(($) => $.settings.viewUpdate)}
                      </Button>
                    ) : (
                      <LoadingButton
                        variant="secondary"
                        size="sm"
                        width="compact"
                        busy={appUpdate.state?.status === 'checking'}
                        busyLabel={accountText(($) => $.settings.checkingUpdate)}
                        onClick={() => checkAppUpdate(true)}
                      >
                        {accountText(($) => $.settings.checkUpdate)}
                      </LoadingButton>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
          <div
            role="tabpanel"
            id="panel-training-sound"
            aria-labelledby="tab-training-sound"
            className={styles.tabPanel}
            data-position={panelPosition(1)}
            aria-hidden={current !== 'training-sound'}
            inert={current !== 'training-sound'}
          >
            {current === 'training-sound' && (
              <TrainingSoundSettings
                disabled={busy && operation !== 'training-sound'}
                onBusyChange={handleTrainingSoundBusy}
              />
            )}
          </div>
          <div
            role="tabpanel"
            id="panel-security-title"
            aria-labelledby="tab-security-title"
            className={styles.tabPanel}
            data-position={panelPosition(2)}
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
                    <Button
                      variant="secondary"
                      width="auto"
                      onClick={() => selectSection('connections')}
                    >
                      {accountText(($) => $.oauth.managementTitle)}{' '}
                      <ArrowIcon direction="up-right" />
                    </Button>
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
                                  placeholder={authText(($) => $.validation.registerPasswordFormat)}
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
                          <div className={`${styles.actions} ${styles.passwordActions}`}>
                            <Button
                              id="password-cancel"
                              variant="secondary"
                              disabled={busy}
                              onClick={resetPassword}
                            >
                              {t(($) => $.actions.reset)}
                            </Button>
                            <LoadingButton
                              width="auto"
                              type="submit"
                              busy={operation === 'password'}
                              disabled={busy || !data}
                              busyLabel={t(($) => $.loading.changingPassword)}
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
                      variant="danger-soft"
                      width="auto"
                      motion="rise"
                      busy={operation === 'logout'}
                      disabled={busy}
                      busyLabel={t(($) => $.loading.signingOut)}
                      onClick={() => void exit()}
                    >
                      {t(($) => $.actions.logout)}
                    </LoadingButton>
                  </div>
                  <div className={styles.exit}>
                    <div className={styles.sessionCopy}>
                      <h2>{accountText(($) => $.settings.exportTitle)}</h2>
                      <p>{accountText(($) => $.settings.exportNote)}</p>
                    </div>
                    <LoadingButton
                      variant="secondary"
                      width="auto"
                      motion="rise"
                      busy={operation === 'export'}
                      disabled={busy || !data}
                      busyLabel={accountText(($) => $.settings.exporting)}
                      onClick={() => void handleExportData()}
                    >
                      {accountText(($) => $.settings.exportAction)}
                    </LoadingButton>
                  </div>
                  <div className={styles.exit}>
                    <div className={styles.sessionCopy}>
                      <h2>{accountText(($) => $.settings.deleteTitle)}</h2>
                      <p>
                        {data?.user.role === 'ADMIN'
                          ? accountText(($) => $.settings.deleteAdminNote)
                          : accountText(($) => $.settings.deleteNote)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="danger-soft"
                      width="auto"
                      motion="rise"
                      disabled={busy || !data || data.user.role === 'ADMIN'}
                      onClick={() => setDeleteDialogOpen(true)}
                    >
                      {accountText(($) => $.settings.deleteAction)}
                    </Button>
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
            data-position={panelPosition(3)}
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
            data-position={panelPosition(4)}
            aria-hidden={current !== 'ai'}
            inert={current !== 'ai'}
          >
            {current === 'ai' && (
              <AiSettings onBusyChange={(saving) => setOperation(saving ? 'ai' : null)} />
            )}
          </div>
        </div>
      </div>
      {data && (
        <DeleteAccountDialog
          open={deleteDialogOpen}
          username={data.user.username}
          passwordEnabled={data.user.passwordEnabled}
          onClose={() => setDeleteDialogOpen(false)}
          onDeleted={() => {
            setDeleteDialogOpen(false)
            toast.show({
              id: 'account-deleted',
              title: feedbackText(($) => $.accountDeleted),
              tone: 'info',
            })
            void navigate('/login', { replace: true, state: { loggedOut: true } })
          }}
        />
      )}
    </Shell>
  )
}
