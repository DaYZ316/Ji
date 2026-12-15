import { type MouseEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { getMembership, type Membership } from '@/shared/api/account'
import { logout } from '@/shared/api/client'
import { describeError, type ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, invalidateTags, readQuery } from '@/shared/api/queryCache'
import {
  announceAiPlanRefresh,
  claimDailyBonus,
  dismissDailyCheckin,
  isDailyCheckinDismissed,
  subscribeAiPlan,
} from '@/shared/account/aiPlan'
import { tierName } from '@/shared/account/labels'
import { RedeemCodeDialog } from '@/shared/account/RedeemCodeDialog'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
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

const autoShownCheckins = new Set<string>()
const MEMBERSHIP_KEY = '/api/v1/membership/me'
const MEMBERSHIP_STALE_MS = 60_000
const MEMBERSHIP_TAGS = ['account', 'account:membership'] as const
const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

function formatRemainingTerm(
  expiresAt: string,
  now: number,
  t: TFunction<'common'>,
): string | undefined {
  const timestamp = Date.parse(expiresAt)
  if (!Number.isFinite(timestamp)) return undefined
  const remainingMs = timestamp - now
  if (remainingMs <= 0) return undefined
  if (remainingMs >= DAY_MS) {
    return t(($) => $.membership.term.daysLeft, { days: Math.ceil(remainingMs / DAY_MS) })
  }
  if (remainingMs >= HOUR_MS) {
    return t(($) => $.membership.term.hoursLeft, { hours: Math.floor(remainingMs / HOUR_MS) })
  }
  return t(($) => $.membership.term.minutesLeft, {
    minutes: Math.min(59, Math.max(1, Math.ceil(remainingMs / MINUTE_MS))),
  })
}

// Branded Ji points icon: 32x32 open orbit stroke in ink with orange Ji dot and energy spark.
function PointsBalanceIcon() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M25.7 12.1a10.5 10.5 0 1 1-5.8-5.8"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="23.4" cy="8.6" r="2.3" fill="var(--primary)" />
      <path
        d="M16 10.4c.6 3.2 2.4 5 5.6 5.6-3.2.6-5 2.4-5.6 5.6-.6-3.2-2.4-5-5.6-5.6 3.2-.6 5-2.4 5.6-5.6Z"
        fill="var(--primary)"
      />
    </svg>
  )
}

function CheckinSparkIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.75 9.55 5.45 13.25 7 9.55 8.55 8 12.25 6.45 8.55 2.75 7l3.7-1.55L8 1.75Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12.75 11.25v2.5M11.5 12.5H14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CheckinDoneIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m5.5 8.2 1.7 1.7 3.4-3.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Each page mounts its own header, so a menu link would unmount the panel mid-close.
// The link marks the navigation; the new page's menu mounts open and plays the close there.
// It also carries the page it left, so the highlight can move from that item to the new one.
type MenuState = { accountMenuClosing?: boolean; accountMenuFrom?: string } | null

function matches(path: string | undefined, to: string, end = false) {
  return path !== undefined && (path === to || (!end && path.startsWith(to + '/')))
}

export function AccountMenu() {
  const { open: jioOpen, displayMode: jioDisplayMode, setToolbarHost, plan } = useJio()
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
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
  const [checkinOpen, setCheckinOpen] = useState(false)
  const [redeemOpen, setRedeemOpen] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [checkinError, setCheckinError] = useState<ErrorDescription>()
  if ((jioOpen || open || redeemOpen) && checkinOpen) {
    setCheckinOpen(false)
  }
  const navigate = useNavigate()
  const toast = useToast()
  useErrorNotification('logout', logoutError)
  useErrorNotification('daily-checkin', checkinError)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const checkinPanel = useRef<HTMLDivElement>(null)
  const claimController = useRef<AbortController | null>(null)
  const logoutButton = useRef<HTMLButtonElement>(null)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const navigationId = useId()
  const checkinTitleId = useId()
  const logoutTitleId = useId()
  const logoutDescriptionId = useId()
  const locale = getLocale()
  const userId = user?.id
  const displayName = user?.nickname || user?.username || ''
  const isAdmin = user?.role === 'ADMIN'
  const isPaidTier =
    !isAdmin && (plan?.tier === 'MEMBER' || plan?.tier === 'PREMIUM' || plan?.tier === 'DIRECT')
  const identityBadge = isAdmin
    ? t(($) => $.header.admin)
    : plan
      ? t(($) => $.membership.tiers[plan.tier])
      : undefined
  const needsMembershipExpiry = Boolean(
    userId && !isAdmin && (plan?.tier === 'MEMBER' || plan?.tier === 'PREMIUM'),
  )
  const [membershipState, setMembershipState] = useState<{
    userId: string
    data: Membership
  } | null>(() => {
    if (!userId) return null
    const cached = readQuery<Membership>(MEMBERSHIP_KEY)?.data
    return cached ? { userId, data: cached } : null
  })
  const [membershipRevision, setMembershipRevision] = useState(0)
  const [now, setNow] = useState(Date.now)
  const membership = userId && membershipState?.userId === userId ? membershipState.data : undefined
  const activeExpiresAt =
    needsMembershipExpiry &&
    membership &&
    membership.status === 'ACTIVE' &&
    membership.tier === plan?.tier
      ? membership.expiresAt
      : null
  const membershipTerm =
    !isAdmin && plan?.tier === 'DIRECT'
      ? t(($) => $.membership.term.permanent)
      : activeExpiresAt
        ? formatRemainingTerm(activeExpiresAt, now, t)
        : undefined
  const identityBadgeTooltip =
    activeExpiresAt && membershipTerm
      ? `${t(($) => $.membership.term.expiresTooltip, { date: date(activeExpiresAt) })} · ${t(($) => $.membership.viewPlans)}`
      : t(($) => $.membership.viewPlans)
  const label = [t(($) => $.navigation.account), displayName].filter(Boolean).join(' · ')
  const checkinDayKey = plan?.freeDailyResetsAt ?? 'today'
  const checkinBadgeCount =
    plan?.dailyClaimable && plan.dailyGrantPoints > 0 ? plan.dailyGrantPoints : null
  const avatarLabel =
    checkinBadgeCount !== null
      ? `${label} · ${t(($) => $.dailyCheckin.avatarHint, { points: formatNumber(checkinBadgeCount, locale) })}`
      : label
  const showMenuPoints = Boolean(plan?.usesPoints && !plan.admin && plan.totalPoints !== null)
  const showMenuCheckin = Boolean(plan?.usesPoints && !plan.admin && plan.dailyGrantPoints > 0)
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
      await navigate('/login', { replace: true, state: { loggedOut: true } })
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

  const dismissCheckinPopover = useCallback(() => {
    setCheckinOpen(false)
    if (userId) {
      dismissDailyCheckin(userId, checkinDayKey)
    }
  }, [userId, checkinDayKey])

  async function handleClaim() {
    if (claiming) return
    toast.dismiss('daily-checkin')
    setCheckinError(undefined)
    setClaiming(true)
    const abort = new AbortController()
    claimController.current = abort
    try {
      const result = await claimDailyBonus(abort.signal)
      if (abort.signal.aborted) return
      announceAiPlanRefresh(result.plan)
      if (user?.id) dismissDailyCheckin(user.id, checkinDayKey)
      setCheckinOpen(false)
      toast.show({
        id: 'daily-checkin-success',
        tone: 'success',
        title: result.alreadyClaimed
          ? t(($) => $.dailyCheckin.alreadyClaimed)
          : t(($) => $.dailyCheckin.claimedToast, {
              points: formatNumber(result.grantedPoints, locale),
            }),
      })
    } catch (failure) {
      if (!abort.signal.aborted) {
        setCheckinError(describeError(failure))
      }
    } finally {
      if (claimController.current === abort) {
        claimController.current = null
      }
      if (!abort.signal.aborted) {
        setClaiming(false)
      }
    }
  }

  useEffect(() => {
    return () => {
      claimController.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!user?.id || !plan?.dailyClaimable || jioOpen || open || arrivedClosing || redeemOpen)
      return
    const sessionKey = `${user.id}:${checkinDayKey}`
    if (autoShownCheckins.has(sessionKey)) return
    if (isDailyCheckinDismissed(user.id, checkinDayKey)) return

    let timer = 0
    let observer: MutationObserver | undefined
    const scheduleOpen = () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      timer = window.setTimeout(
        () => {
          autoShownCheckins.add(sessionKey)
          setCheckinOpen(true)
        },
        reduced ? 0 : 240,
      )
    }

    if (document.documentElement.hasAttribute('data-startup')) {
      observer = new MutationObserver(() => {
        if (!document.documentElement.hasAttribute('data-startup')) {
          observer?.disconnect()
          observer = undefined
          scheduleOpen()
        }
      })
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-startup'],
      })
    } else {
      scheduleOpen()
    }

    return () => {
      window.clearTimeout(timer)
      observer?.disconnect()
    }
  }, [user?.id, plan?.dailyClaimable, checkinDayKey, jioOpen, open, arrivedClosing, redeemOpen])

  useEffect(() => {
    if (!checkinOpen) return

    function outside(event: PointerEvent) {
      if (claiming) return
      const target = event.target
      if (target instanceof Element && target.closest('[data-scrollbar-track], [role="tooltip"]')) {
        return
      }
      if (target instanceof Node && !container.current?.contains(target)) {
        dismissCheckinPopover()
      }
    }

    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || claiming) return
      const focusInside =
        document.activeElement instanceof Node &&
        checkinPanel.current?.contains(document.activeElement)
      dismissCheckinPopover()
      if (focusInside) trigger.current?.focus({ preventScroll: true })
    }

    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [checkinOpen, claiming, dismissCheckinPopover])

  useEffect(() => {
    const refresh = () => setMembershipRevision((value) => value + 1)
    window.addEventListener('ji:agent-data-updated', refresh)
    const unsubscribePlan = subscribeAiPlan(refresh)
    return () => {
      window.removeEventListener('ji:agent-data-updated', refresh)
      unsubscribePlan()
    }
  }, [])

  useEffect(() => {
    if (!userId || !needsMembershipExpiry) return
    const controller = new AbortController()
    fetchQuery(MEMBERSHIP_KEY, (signal) => getMembership(signal), {
      staleMs: MEMBERSHIP_STALE_MS,
      tags: MEMBERSHIP_TAGS,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setMembershipState({ userId, data })
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [userId, needsMembershipExpiry, open, membershipRevision])

  useEffect(() => {
    if (!open || !activeExpiresAt) return
    const timer = window.setInterval(() => setNow(Date.now()), MINUTE_MS)
    return () => window.clearInterval(timer)
  }, [open, activeExpiresAt])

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
      {/* The budding tools shove this wrapper, leaving the launcher's own transitions alone. */}
      <div className={styles.accountShoved}>
        <div
          ref={setToolbarHost}
          className={styles.accountJioTools}
          inert={!jioOpen}
          aria-hidden={!jioOpen}
        />
        <JioLauncher />
      </div>
      <Tooltip content={open || checkinOpen ? '' : avatarLabel} side="bottom">
        <button
          type="button"
          ref={trigger}
          className={styles.accountAvatar}
          aria-label={avatarLabel}
          aria-expanded={open}
          aria-controls={navigationId}
          data-checkin-claimable={checkinBadgeCount !== null || undefined}
          disabled={jioOpen}
          aria-hidden={jioOpen || undefined}
          onClick={() => {
            if (checkinOpen) dismissCheckinPopover()
            if (!open) setNow(Date.now())
            setOpen((current) => !current)
          }}
        >
          <svg className={styles.accountRing} viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="19" pathLength="1" />
          </svg>
          <span className={styles.accountFace}>
            <Avatar seed={user?.id} url={user?.avatarUrl} />
          </span>
          {checkinBadgeCount !== null && (
            <span className={styles.accountCheckinBadge} aria-hidden="true">
              +{formatNumber(checkinBadgeCount, locale)}
            </span>
          )}
        </button>
      </Tooltip>
      {plan?.usesPoints && plan.dailyGrantPoints > 0 && (
        <div
          ref={checkinPanel}
          className={styles.accountCheckinPanel}
          role="region"
          aria-labelledby={checkinTitleId}
          hidden={!checkinOpen}
          inert={!checkinOpen || jioOpen}
        >
          <div className={styles.accountCheckinHeader}>
            <strong id={checkinTitleId} className={styles.accountCheckinTitle}>
              {t(($) => $.dailyCheckin.title)}
            </strong>
          </div>
          <div className={styles.accountCheckinBody}>
            <div className={styles.accountCheckinReward}>
              <span className={styles.accountCheckinFigure}>
                +{formatNumber(plan.dailyGrantPoints, locale)}
              </span>
              <span className={styles.accountCheckinUnit}>{t(($) => $.dailyCheckin.unit)}</span>
            </div>
            <p className={styles.accountCheckinNote}>
              {t(($) => $.dailyCheckin.note, { days: plan.dailyTtlDays })}
            </p>
            <LoadingButton
              type="button"
              variant="primary"
              size="sm"
              width="full"
              busy={claiming}
              busyLabel={t(($) => $.dailyCheckin.claiming)}
              onClick={() => void handleClaim()}
            >
              {t(($) => $.dailyCheckin.claim)}
            </LoadingButton>
          </div>
        </div>
      )}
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
              <span className={styles.accountIdentityMain}>
                <strong>{displayName}</strong>
                {identityBadge && (
                  <Tooltip content={identityBadgeTooltip} side="bottom">
                    <NavLink
                      to="/membership"
                      state={{ accountMenuClosing: true }}
                      className={styles.accountRole}
                      data-admin={isAdmin || undefined}
                      data-paid={isPaidTier || undefined}
                      onClick={(event) => {
                        stayOnCurrentPage(event)
                        setOpen(false)
                      }}
                    >
                      <span>{identityBadge}</span>
                      {membershipTerm && (
                        <>
                          <span className={styles.accountRoleSep} aria-hidden="true">
                            ·
                          </span>
                          <span className={styles.accountRoleTerm}>{membershipTerm}</span>
                        </>
                      )}
                    </NavLink>
                  </Tooltip>
                )}
              </span>
              {showMenuPoints && plan?.totalPoints !== null && plan?.totalPoints !== undefined && (
                <Tooltip content={t(($) => $.dailyCheckin.menuBalance)} side="bottom">
                  <NavLink
                    to="/account/ai/points"
                    state={closingState}
                    className={styles.accountIdentityPoints}
                    aria-label={t(($) => $.dailyCheckin.totalBalance, {
                      total: formatNumber(plan.totalPoints, locale),
                    })}
                    onClick={(event) => {
                      stayOnCurrentPage(event)
                      setOpen(false)
                    }}
                  >
                    <span className={styles.accountPointsMark} aria-hidden="true">
                      <PointsBalanceIcon />
                    </span>
                    <span className={styles.accountPointsValue}>
                      {formatNumber(plan.totalPoints, locale)}
                    </span>
                  </NavLink>
                </Tooltip>
              )}
            </div>
          ) : !error ? (
            <p className={styles.accountIdentity}>{t(($) => $.header.userLoading)}</p>
          ) : null}
          {showMenuCheckin && (
            <div className={styles.accountCheckinMenu}>
              {plan?.dailyClaimable ? (
                <button
                  type="button"
                  className={styles.accountCheckinMenuBtn}
                  disabled={claiming}
                  aria-busy={claiming}
                  onClick={() => void handleClaim()}
                >
                  <span className={styles.accountCheckinMenuLabel}>
                    <span className={styles.accountCheckinMark} aria-hidden="true">
                      <CheckinSparkIcon />
                    </span>
                    <span>
                      {claiming
                        ? t(($) => $.dailyCheckin.claiming)
                        : t(($) => $.dailyCheckin.menuClaim)}
                    </span>
                  </span>
                  <span className={styles.accountCheckinMenuPill}>
                    +{formatNumber(plan.dailyGrantPoints, locale)}
                  </span>
                </button>
              ) : (
                <div className={styles.accountCheckinMenuDone}>
                  <span className={styles.accountCheckinMenuLabel}>
                    <span className={styles.accountCheckinDoneMark} aria-hidden="true">
                      <CheckinDoneIcon />
                    </span>
                    <span>{t(($) => $.dailyCheckin.menuClaimed)}</span>
                  </span>
                  <span className={styles.accountCheckinMenuAmount}>
                    +{formatNumber(plan?.dailyGrantPoints ?? 0, locale)}
                  </span>
                </div>
              )}
            </div>
          )}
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
            <button type="button" aria-haspopup="dialog" onClick={() => setRedeemOpen(true)}>
              {t(($) => $.navigation.redeemCode)}
            </button>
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
                <NavLink
                  to="/admin/redemption-codes"
                  data-previous={previous('/admin/redemption-codes')}
                  state={closingState}
                  onClick={stayOnCurrentPage}
                >
                  {t(($) => $.navigation.redemptionCodes)}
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
      {redeemOpen && (
        <RedeemCodeDialog
          open
          onClose={() => setRedeemOpen(false)}
          onRedeemed={(nextMembership) => {
            invalidateTags(['account', 'account:membership'])
            window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
            announceAiPlanRefresh()
            setRedeemOpen(false)
            toast.show({
              id: 'membership-redeemed',
              tone: 'success',
              title: accountText(($) => $.membership.redeemSuccessTitle, {
                tier: tierName(nextMembership.tier),
              }),
              description: nextMembership.expiresAt
                ? accountText(($) => $.membership.redeemSuccessExpires, {
                    date: date(nextMembership.expiresAt),
                  })
                : accountText(($) => $.membership.redeemSuccessPermanent),
            })
          }}
          onPointsRedeemed={(result) => {
            invalidateTags(['account', 'account:ai-plan'])
            window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
            announceAiPlanRefresh(result.plan)
            setRedeemOpen(false)
            toast.show({
              id: 'points-redeemed',
              tone: 'success',
              title: accountText(($) => $.membership.redeemPointsSuccessTitle, {
                points: formatNumber(result.grantedPoints, locale),
              }),
              description: accountText(($) => $.membership.redeemPointsSuccessBody, {
                total: formatNumber(result.plan.totalPoints ?? result.grantedPoints, locale),
              }),
            })
          }}
        />
      )}
    </div>
  )
}
