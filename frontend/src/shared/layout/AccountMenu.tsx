import { type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { logout } from '@/shared/api/client'
import { describeError, type ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Avatar } from '@/shared/ui/Avatar'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { LanguageButton } from './LanguageButton'
import { ThemeButton } from './ThemeButton'
import { JioLauncher } from '@/shared/jio/JioLauncher'
import { useJio } from '@/shared/jio/context'
import styles from './Shell.module.css'

// Each page mounts its own header, so a menu link would unmount the panel mid-close.
// The link marks the navigation; the new page's menu mounts open and plays the close there.
// It also carries the page it left, so the highlight can move from that item to the new one.
type MenuState = { accountMenuClosing?: boolean; accountMenuFrom?: string } | null

function matches(path: string | undefined, to: string, end = false) {
  return path !== undefined && (path === to || (!end && path.startsWith(to + '/')))
}

export function AccountMenu() {
  const {
    open: jioOpen,
    aiEnabled: aiPlanEnabled,
    displayMode: jioDisplayMode,
    setToolbarHost,
    plan,
  } = useJio()
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('common')
  const location = useLocation()
  const [arrival] = useState(() => location.state as MenuState)
  const arrivedClosing = arrival?.accountMenuClosing === true
  // A page switch remounts the header while the panel stays open; the AI tools
  // are already out, so they settle in place instead of budding out again.
  const [jioInstant, setJioInstant] = useState(jioOpen)
  if (!jioOpen && jioInstant) setJioInstant(false)
  const fromPath = arrivedClosing ? arrival?.accountMenuFrom : undefined
  const swapPending = fromPath !== undefined
  // swap: the old page is still lit; handoff: the highlight is moving to the new page.
  const [phase, setPhase] = useState<'swap' | 'handoff' | undefined>(
    swapPending ? 'swap' : undefined,
  )
  const [previousPath, setPreviousPath] = useState(fromPath)
  const [open, setOpen] = useState(arrivedClosing)
  if (jioOpen && open) setOpen(false)
  const [instant, setInstant] = useState(arrivedClosing)
  // Once opened, a close plays the merge; before the first open the tools simply rest hidden.
  const [opened, setOpened] = useState(arrivedClosing)
  if (open && !opened) setOpened(true)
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
  const panel = useRef<HTMLDivElement>(null)
  const navigationId = useId()
  const logoutTitleId = useId()
  const logoutDescriptionId = useId()
  const displayName = user?.nickname || user?.username || ''
  const isAdmin = user?.role === 'ADMIN'
  const isPaidTier = !isAdmin && (plan?.tier === 'MEMBER' || plan?.tier === 'PREMIUM')
  const identityBadge = isAdmin
    ? t(($) => $.header.admin)
    : plan
      ? t(($) => $.membership.tiers[plan.tier])
      : undefined
  const label = [t(($) => $.navigation.account), displayName].filter(Boolean).join(' · ')
  const closingState = { accountMenuClosing: true, accountMenuFrom: location.pathname }
  const previous = (to: string, end = false) =>
    (matches(previousPath, to, end) && !matches(location.pathname, to, end)) || undefined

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
    const panelNode = panel.current
    let timer = 0

    function close() {
      window.clearTimeout(timer)
      panelNode?.removeEventListener('transitionend', handOffDone)
      closePending.current = false
      setInstant(false)
      setPhase(undefined)
      setOpen(false)
      setPreviousPath(undefined)
      // Drop the mark so a reload or Back does not replay the close.
      void navigate({ pathname, search, hash }, { replace: true, state: null })
    }

    function handOffDone(event: TransitionEvent) {
      if (event.propertyName === 'clip-path' && event.pseudoElement === '::after') close()
    }

    // Two frames: the open panel is painted first, so the hand-off and close transition from it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!swapPending || matchMedia('(prefers-reduced-motion: reduce)').matches) {
          close()
          return
        }
        // Move the highlight to the new page first (still without entrance), then close.
        setPhase('handoff')
        panelNode?.addEventListener('transitionend', handOffDone)
        timer = window.setTimeout(close, 800)
      })
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      panelNode?.removeEventListener('transitionend', handOffDone)
    }
  }, [navigate, pathname, search, hash, swapPending])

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
      data-instant={instant || undefined}
      data-merging={(!open && opened) || undefined}
      data-jio-open={jioOpen || undefined}
      data-jio-instant={jioInstant || undefined}
      data-jio-mode={jioDisplayMode}
      onBlur={(event) => {
        if (!confirmingLogout && !leaving && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      {/* The budding tools shove this wrapper, leaving the launcher's own transitions alone.
          Free accounts have no AI entry at all; the settings page carries the upgrade path. */}
      {aiPlanEnabled && (
        <div className={styles.accountShoved}>
          <div
            ref={setToolbarHost}
            className={styles.accountJioTools}
            inert={!jioOpen}
            aria-hidden={!jioOpen}
          />
          <JioLauncher />
        </div>
      )}
      <Tooltip content={label} side="bottom">
        <button
          type="button"
          ref={trigger}
          className={styles.accountAvatar}
          aria-label={label}
          aria-expanded={open}
          aria-controls={navigationId}
          disabled={jioOpen}
          aria-hidden={jioOpen || undefined}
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
      {/* Language and theme split off from the avatar while the menu is open. */}
      <div className={styles.accountGoo} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <svg className={styles.accountGooFilter} aria-hidden="true" focusable="false">
        <filter id="ji-account-split-goo" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="5" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" />
        </filter>
      </svg>
      <div className={styles.accountTools} inert={jioOpen || !open}>
        <LanguageButton />
        <ThemeButton />
      </div>
      <div
        className={styles.accountPanel}
        ref={panel}
        id={navigationId}
        hidden={!open}
        inert={!open || jioOpen}
        data-instant={instant || undefined}
        data-swap={phase === 'swap' || undefined}
        data-handoff={phase === 'handoff' || undefined}
      >
        <div className={styles.accountTrack}>
          {user ? (
            <div className={styles.accountIdentity}>
              <strong>{displayName}</strong>
              {identityBadge && (
                <span
                  className={styles.accountRole}
                  data-admin={isAdmin || undefined}
                  data-paid={isPaidTier || undefined}
                >
                  {identityBadge}
                </span>
              )}
            </div>
          ) : !error ? (
            <p className={styles.accountIdentity}>{t(($) => $.header.userLoading)}</p>
          ) : null}
          <nav
            className={styles.accountLinks}
            aria-label={t(($) => $.navigation.account)}
            onClick={() => setOpen(false)}
          >
            <NavLink
              to="/profile"
              end
              data-previous={previous('/profile', true)}
              state={closingState}
              onClick={stayOnCurrentPage}
            >
              {t(($) => $.navigation.personalHome)}
            </NavLink>
            <NavLink
              to="/account"
              data-previous={previous('/account')}
              state={closingState}
              onClick={stayOnCurrentPage}
            >
              {t(($) => $.navigation.settings)}
            </NavLink>
            {user?.role === 'ADMIN' && (
              <div className={styles.accountAdmin}>
                <NavLink
                  to="/users"
                  data-previous={previous('/users')}
                  state={closingState}
                  onClick={stayOnCurrentPage}
                >
                  {t(($) => $.navigation.users)}
                </NavLink>
                <NavLink
                  to="/admin/exercises"
                  data-previous={previous('/admin/exercises')}
                  state={closingState}
                  onClick={stayOnCurrentPage}
                >
                  {t(($) => $.navigation.exerciseManagement)}
                </NavLink>
                <NavLink
                  to="/admin/flyway"
                  data-previous={previous('/admin/flyway')}
                  state={closingState}
                  onClick={stayOnCurrentPage}
                >
                  {t(($) => $.navigation.flyway)}
                </NavLink>
                <NavLink
                  to="/admin/ai"
                  data-previous={previous('/admin/ai')}
                  state={closingState}
                  onClick={stayOnCurrentPage}
                >
                  {t(($) => $.navigation.officialAi)}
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
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            disabled={leaving}
            onClick={() => setConfirmingLogout(false)}
          >
            {t(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            variant="danger"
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
