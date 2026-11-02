import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { logout } from '@/shared/api/client'
import { describeError, type ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Avatar } from '@/shared/ui/Avatar'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import styles from './Shell.module.css'

// Each page mounts its own header, so a menu link would unmount the panel mid-close.
// The link marks the navigation; the new page's menu mounts open and plays the close there.
const closingState = { accountMenuClosing: true }

export function AccountMenu() {
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('common')
  const location = useLocation()
  const [arrivedClosing] = useState(
    () => (location.state as { accountMenuClosing?: boolean } | null)?.accountMenuClosing === true,
  )
  const [open, setOpen] = useState(arrivedClosing)
  const [instant, setInstant] = useState(arrivedClosing)
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [logoutError, setLogoutError] = useState<ErrorDescription>()
  const navigate = useNavigate()
  const toast = useToast()
  useErrorNotification('logout', logoutError)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const logoutButton = useRef<HTMLButtonElement>(null)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  const navigationId = useId()
  const logoutTitleId = useId()
  const logoutDescriptionId = useId()
  const displayName = user?.nickname || user?.username || ''
  const label = [t(($) => $.navigation.account), displayName].filter(Boolean).join(' · ')

  function stayOnCurrentPage(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.currentTarget.pathname === location.pathname &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault()
    }
  }

  async function exit() {
    if (leaving) return
    toast.dismiss('logout')
    setLogoutError(undefined)
    setLeaving(true)
    try {
      await logout()
      await navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(describeError(error))
      setLeaving(false)
    }
  }

  const { pathname, search, hash } = location
  const closePending = useRef(arrivedClosing)
  useEffect(() => {
    if (!closePending.current) return
    // Two frames: the open panel is painted first, so the close transitions from it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        closePending.current = false
        setInstant(false)
        setOpen(false)
        // Drop the mark so a reload or Back does not replay the close.
        void navigate({ pathname, search, hash }, { replace: true, state: null })
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [navigate, pathname, search, hash])

  useEffect(() => {
    if (!confirmingLogout) return
    const node = logoutDialog.current
    if (!node) return
    const button = logoutButton.current
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      button?.focus({ preventScroll: true })
    }
  }, [confirmingLogout])

  useEffect(() => {
    if (!open || confirmingLogout || leaving) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, confirmingLogout, leaving])

  return (
    <div
      className={styles.accountMenu}
      ref={container}
      data-open={open || undefined}
      onBlur={(event) => {
        if (!confirmingLogout && !leaving && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      <Tooltip content={label} side="bottom">
        <button
          type="button"
          ref={trigger}
          className={styles.accountAvatar}
          aria-label={label}
          aria-expanded={open}
          aria-controls={navigationId}
          onClick={() => setOpen((current) => !current)}
        >
          <svg className={styles.accountRing} viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="19" pathLength="1" />
          </svg>
          <span className={styles.accountFace}>
            <Avatar seed={user?.id} url={user?.avatarUrl} />
          </span>
        </button>
      </Tooltip>
      <div
        className={styles.accountPanel}
        id={navigationId}
        hidden={!open}
        data-instant={instant || undefined}
      >
        <div className={styles.accountTrack}>
          {user ? (
            <div className={styles.accountIdentity}>
              <strong>{displayName}</strong>
              <span className={styles.accountRole} data-admin={user.role === 'ADMIN' || undefined}>
                {user.role === 'ADMIN' ? t(($) => $.header.admin) : t(($) => $.header.user)}
              </span>
            </div>
          ) : !error ? (
            <p className={styles.accountIdentity}>{t(($) => $.header.userLoading)}</p>
          ) : null}
          <nav
            className={styles.accountLinks}
            aria-label={t(($) => $.navigation.account)}
            onClick={() => setOpen(false)}
          >
            <NavLink to="/profile" end state={closingState} onClick={stayOnCurrentPage}>
              {t(($) => $.navigation.personalHome)}
            </NavLink>
            <NavLink to="/account" state={closingState} onClick={stayOnCurrentPage}>
              {t(($) => $.navigation.settings)}
            </NavLink>
            {user?.role === 'ADMIN' && (
              <div className={styles.accountAdmin}>
                <NavLink to="/users" state={closingState} onClick={stayOnCurrentPage}>
                  {t(($) => $.navigation.users)}
                </NavLink>
                <NavLink to="/admin/exercises" state={closingState} onClick={stayOnCurrentPage}>
                  {t(($) => $.navigation.exerciseManagement)}
                </NavLink>
                <NavLink to="/admin/flyway" state={closingState} onClick={stayOnCurrentPage}>
                  {t(($) => $.navigation.flyway)}
                </NavLink>
              </div>
            )}
          </nav>
        </div>
        <button
          type="button"
          ref={logoutButton}
          className={styles.accountLogout}
          disabled={leaving}
          data-active={confirmingLogout || undefined}
          aria-haspopup="dialog"
          onClick={() => setConfirmingLogout(true)}
        >
          {t(($) => $.actions.logout)}
        </button>
      </div>
      <dialog
        ref={logoutDialog}
        className={styles.logoutDialog}
        aria-labelledby={logoutTitleId}
        aria-describedby={logoutDescriptionId}
        onCancel={(event) => {
          event.preventDefault()
          if (!leaving) setConfirmingLogout(false)
        }}
      >
        <h2 id={logoutTitleId}>{t(($) => $.header.logoutTitle)}</h2>
        <p id={logoutDescriptionId}>{t(($) => $.header.logoutDescription)}</p>
        <div className={styles.logoutActions}>
          <button
            type="button"
            className="secondary"
            disabled={leaving}
            onClick={() => setConfirmingLogout(false)}
          >
            {t(($) => $.picker.cancel)}
          </button>
          <LoadingButton
            type="button"
            className={styles.logoutConfirm}
            busy={leaving}
            busyLabel={t(($) => $.loading.signingOut)}
            onClick={() => void exit()}
          >
            {t(($) => $.actions.logout)}
          </LoadingButton>
        </div>
      </dialog>
    </div>
  )
}
