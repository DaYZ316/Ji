import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { announceAiPlanRefresh, type AiPlan, claimDailyBonus } from '@/shared/account/aiPlan'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { RefreshButton } from '@/shared/ui/RefreshButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { useJio } from '@/shared/jio/context'
import type { ChatEvent } from '@/shared/jio/chatApi'
import type { AiChannelConnection } from '@/shared/jio/aiChannels'
import {
  type AiQuotaView,
  fetchPersonalAiQuota,
  isExhaustedAiQuota,
  isLowAiQuota,
  readCachedAiQuota,
  writeCachedAiQuota,
} from '@/shared/jio/aiQuota'
import styles from './JioQuotaIndicator.module.css'

function OfficialPointsBadge({ userId }: { userId: string }) {
  const { plan, refreshPlan } = useJio()
  const { t } = useTranslation('jio')

  useEffect(() => {
    if (!userId || !refreshPlan) return
    let lastTrigger = 0
    let streamTimer: ReturnType<typeof setTimeout> | undefined
    const trigger = (force = false) => {
      const now = Date.now()
      if (!force && now - lastTrigger < 8000) return
      lastTrigger = now
      refreshPlan()
    }
    const onFocus = () => {
      if (document.visibilityState === 'visible') trigger()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') trigger()
    }
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (event.kind !== 'STATE' && event.kind !== 'NOTIFICATION' && event.kind !== 'RESET') return
      clearTimeout(streamTimer)
      streamTimer = setTimeout(() => trigger(true), 500)
    }
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') trigger()
    }, 60000)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      clearTimeout(streamTimer)
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [userId, refreshPlan])

  if (!plan) {
    return (
      <span className={styles.pointsSkeleton} aria-hidden="true">
        <Skeleton />
      </span>
    )
  }

  if (plan.admin) {
    return (
      <Tooltip content={t(($) => $.quota.adminUnlimited)}>
        <span className={styles.points} tabIndex={0}>
          {t(($) => $.quota.unlimited)}
        </span>
      </Tooltip>
    )
  }

  if (!plan.usesPoints) {
    return null
  }

  const remaining = plan.totalPoints ?? 0
  const baseRemaining = plan.baseRemainingPoints ?? 0
  const baseTotal = plan.baseTotalPoints ?? 0
  const dailyRemaining = plan.dailyRemainingPoints
  const exhausted = remaining <= 0
  const low = !exhausted && baseTotal > 0 && remaining / baseTotal <= 0.2
  const locale = getLocale()
  const formattedRemaining = formatNumber(remaining, locale)
  const formattedBase = formatNumber(baseRemaining, locale)
  const formattedDaily = formatNumber(dailyRemaining, locale)
  const tooltip = plan.periodEnd
    ? t(($) => $.quota.pointsTooltipWithReset, {
        remaining: formattedRemaining,
        base: formattedBase,
        daily: formattedDaily,
        days: plan.dailyTtlDays,
        cycleDays: plan.cycleDays,
        date: date(plan.periodEnd),
      })
    : t(($) => $.quota.pointsTooltip, {
        remaining: formattedRemaining,
        base: formattedBase,
        daily: formattedDaily,
        days: plan.dailyTtlDays,
      })

  if (exhausted) {
    return (
      <ExhaustedPointsPopover
        plan={plan}
        formattedRemaining={formattedRemaining}
        refreshPlan={refreshPlan}
      />
    )
  }

  return (
    <Tooltip content={tooltip}>
      <span className={styles.points} data-low={low || undefined} tabIndex={0}>
        {t(($) => $.quota.pointsCompact, { remaining: formattedRemaining })}
      </span>
    </Tooltip>
  )
}

function ExhaustedPointsPopover({
  plan,
  formattedRemaining,
  refreshPlan,
}: {
  plan: AiPlan
  formattedRemaining: string
  refreshPlan?: () => void
}) {
  const { t } = useTranslation('jio')
  const locale = getLocale()
  const toast = useToast()
  const panelId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState<ErrorDescription>()
  useErrorNotification('jio-daily-bonus-claim', claimError)

  const position = useCallback(() => {
    const button = trigger.current
    const menu = panel.current
    if (!button || !menu || !menu.matches(':popover-open')) return
    const rect = button.getBoundingClientRect()
    if (!rect.width || !rect.height) {
      menu.hidePopover()
      return
    }
    const width = Math.min(296, window.innerWidth - 24)
    const above = rect.top - 16
    const below = window.innerHeight - rect.bottom - 16
    const top = above >= Math.min(220, below)
    menu.dataset.side = top ? 'top' : 'bottom'
    menu.style.setProperty('--quota-width', width + 'px')
    menu.style.setProperty(
      '--quota-height',
      Math.max(80, Math.min(340, top ? above : below)) + 'px',
    )
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
    menu.style.setProperty('--quota-left', left + 'px')
    const height = menu.getBoundingClientRect().height
    const topOffset = top
      ? Math.max(12, rect.top - height - 8)
      : Math.min(window.innerHeight - height - 12, rect.bottom + 8)
    menu.style.setProperty('--quota-top', Math.max(12, topOffset) + 'px')
  }, [])

  useLayoutEffect(() => {
    const menu = panel.current
    if (!menu) return
    if (!open) {
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover()
      return
    }
    if (menu.showPopover && !menu.matches(':popover-open')) menu.showPopover()
    position()
    const observer = new ResizeObserver(position)
    if (trigger.current) observer.observe(trigger.current)
    observer.observe(menu)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, position, plan.dailyClaimable])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !trigger.current?.contains(event.target) &&
        !panel.current?.contains(event.target)
      ) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  async function handleClaimDaily() {
    if (claiming) return
    setClaimError(undefined)
    setClaiming(true)
    try {
      const result = await claimDailyBonus()
      announceAiPlanRefresh()
      refreshPlan?.()
      setOpen(false)
      toast.show({
        id: 'daily-bonus-claimed',
        tone: 'success',
        title: t(($) => $.quota.claimedToastTitle, {
          grant: formatNumber(result.grantedPoints, locale),
        }),
      })
    } catch (error) {
      setClaimError(describeError(error))
    } finally {
      setClaiming(false)
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${styles.points} ${styles.pointsButton}`}
        data-exhausted="true"
        data-open={open || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {t(($) => $.quota.pointsCompact, { remaining: formattedRemaining })}
      </button>

      <div
        ref={panel}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-label={t(($) => $.quota.exhaustedTitle)}
        aria-hidden={!open}
        className={styles.popover}
      >
        <div className={styles.popoverTitleGroup}>
          <span className={styles.popoverTitle}>{t(($) => $.quota.exhaustedTitle)}</span>
          <p className={styles.hint}>{t(($) => $.quota.exhaustedDescription)}</p>
        </div>

        <div className={styles.exhaustedActions}>
          {plan.dailyClaimable && (
            <LoadingButton
              type="button"
              variant="primary"
              width="full"
              busy={claiming}
              busyLabel={t(($) => $.quota.claimingDaily)}
              onClick={() => void handleClaimDaily()}
            >
              {t(($) => $.quota.claimDaily, {
                grant: formatNumber(plan.dailyGrantPoints, locale),
              })}
            </LoadingButton>
          )}
          <Link className={styles.exhaustedLink} to="/membership" onClick={() => setOpen(false)}>
            {t(($) => $.quota.redeemUpgrade)}
          </Link>
          <Link className={styles.exhaustedLink} to="/account#ai" onClick={() => setOpen(false)}>
            {t(($) => $.quota.configureByok)}
          </Link>
          <Link
            className={styles.exhaustedLink}
            to="/account/ai/points"
            onClick={() => setOpen(false)}
          >
            {t(($) => $.quota.viewPoints)}
          </Link>
        </div>
      </div>
    </>
  )
}

function QuotaCountdown({ value, active }: { value: string; active: boolean }) {
  const { t } = useTranslation('jio')
  const [now, setNow] = useState(Date.now)
  const timestamp = Date.parse(value)

  useEffect(() => {
    if (!Number.isFinite(timestamp) || !active) return
    const update = () => {
      if (!document.hidden) setNow(Date.now())
    }
    const immediate = setTimeout(update, 0)
    const timer = setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(immediate)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timestamp, active])

  if (!Number.isFinite(timestamp)) return null
  const minutes = Math.max(0, Math.ceil((timestamp - now) / 60000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes / 60) % 24
  const text =
    minutes === 0
      ? t(($) => $.quota.resetPending)
      : days > 0
        ? t(($) => $.quota.resetDays, { days, hours })
        : hours > 0
          ? t(($) => $.quota.resetHours, { hours, minutes: minutes % 60 })
          : t(($) => $.quota.resetMinutes, { minutes })
  return <time dateTime={value}>{text}</time>
}

function PersonalQuotaPopover({
  userId,
  connection,
  disabled,
}: {
  userId: string
  connection: AiChannelConnection
  disabled: boolean
}) {
  const { t } = useTranslation('jio')
  const { t: ai } = useTranslation('ai')
  const panelId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const refreshRef = useRef<() => void>(() => {})
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<AiQuotaView | null | undefined>(() =>
    readCachedAiQuota(userId, connection.id),
  )
  const [busy, setBusy] = useState(false)
  const effectiveOpen = open && !disabled

  useEffect(() => {
    if (!userId) return
    const abort = new AbortController()
    let pending = false
    let streamTimer: ReturnType<typeof setTimeout> | undefined

    const load = async (manual = false) => {
      if (abort.signal.aborted || pending) return
      pending = true
      setBusy(true)
      try {
        const next = await fetchPersonalAiQuota(connection.id, manual, abort.signal)
        if (!abort.signal.aborted) {
          writeCachedAiQuota(userId, connection.id, next)
          setView(next)
        }
      } catch {
        if (!abort.signal.aborted) {
          setView((old) => (old ? { ...old, stale: true, status: 'UNAVAILABLE' } : null))
        }
      } finally {
        pending = false
        if (!abort.signal.aborted) setBusy(false)
      }
    }

    refreshRef.current = () => {
      void load(true)
    }
    void load(false)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void load(false)
    }
    const onStream = (raw: Event) => {
      const event = (raw as CustomEvent<ChatEvent>).detail
      if (event.kind !== 'STATE' && event.kind !== 'NOTIFICATION' && event.kind !== 'RESET') return
      clearTimeout(streamTimer)
      streamTimer = setTimeout(() => {
        void load(false)
      }, 800)
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load(false)
    }, 60000)

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('ji:jio-stream', onStream)
    return () => {
      clearTimeout(streamTimer)
      clearInterval(timer)
      abort.abort()
      refreshRef.current = () => {}
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('ji:jio-stream', onStream)
    }
  }, [userId, connection.id])

  const position = useCallback(() => {
    const button = trigger.current
    const menu = panel.current
    if (!button || !menu || !menu.matches(':popover-open')) return
    const rect = button.getBoundingClientRect()
    if (!rect.width || !rect.height) {
      menu.hidePopover()
      return
    }
    const width = Math.min(296, window.innerWidth - 24)
    const above = rect.top - 16
    const below = window.innerHeight - rect.bottom - 16
    const top = above >= Math.min(220, below)
    menu.dataset.side = top ? 'top' : 'bottom'
    menu.style.setProperty('--quota-width', width + 'px')
    menu.style.setProperty(
      '--quota-height',
      Math.max(80, Math.min(340, top ? above : below)) + 'px',
    )
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
    menu.style.setProperty('--quota-left', left + 'px')
    const height = menu.getBoundingClientRect().height
    const topOffset = top
      ? Math.max(12, rect.top - height - 8)
      : Math.min(window.innerHeight - height - 12, rect.bottom + 8)
    menu.style.setProperty('--quota-top', Math.max(12, topOffset) + 'px')
  }, [])

  useLayoutEffect(() => {
    const menu = panel.current
    if (!menu) return
    if (!effectiveOpen) {
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover()
      return
    }
    if (menu.showPopover && !menu.matches(':popover-open')) menu.showPopover()
    position()
    const observer = new ResizeObserver(position)
    if (trigger.current) observer.observe(trigger.current)
    observer.observe(menu)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [effectiveOpen, position, view, busy])

  useEffect(() => {
    if (!effectiveOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !trigger.current?.contains(event.target) &&
        !panel.current?.contains(event.target)
      ) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [effectiveOpen])

  const exhausted = isExhaustedAiQuota(view)
  const low = isLowAiQuota(view)
  const status = view?.status
  const statusText =
    status === 'AUTH_FAILED'
      ? ai(($) => $.usagePage.quota.authFailed)
      : status === 'NO_SUBSCRIPTION'
        ? ai(($) => $.usagePage.quota.noSubscription)
        : status === 'UNSUPPORTED'
          ? ai(($) => $.usagePage.quota.unsupported)
          : status === 'CONSOLE_AUTH_REQUIRED'
            ? ai(($) => $.usagePage.quota.consoleAuth)
            : ai(($) => $.usagePage.quota.unavailable)
  const windows = view?.windows ?? []
  const balances = view?.balances ?? []

  function windowLabel(key: string, fallback: string | null) {
    if (key === '5h') return ai(($) => $.usagePage.quota.window['5h'])
    if (key === 'weekly') return ai(($) => $.usagePage.quota.window.weekly)
    if (key === 'monthly') return ai(($) => $.usagePage.quota.window.monthly)
    if (key === 'rolling') return ai(($) => $.usagePage.quota.window.rolling)
    if (key === 'mcp') return ai(($) => $.usagePage.quota.window.mcp)
    return fallback ?? key
  }

  return (
    <>
      <Tooltip
        content={
          effectiveOpen ? '' : low || exhausted ? t(($) => $.quota.lowHint) : t(($) => $.quota.open)
        }
      >
        <button
          ref={trigger}
          type="button"
          className={styles.iconTrigger}
          aria-label={t(($) => $.quota.open)}
          aria-expanded={effectiveOpen}
          aria-controls={panelId}
          aria-haspopup="dialog"
          data-open={effectiveOpen || undefined}
          data-low={low || undefined}
          data-exhausted={exhausted || undefined}
          disabled={disabled}
          onClick={() => {
            if (!disabled) setOpen((value) => !value)
          }}
        >
          <JioActionIcon name="quota" />
        </button>
      </Tooltip>
      <div
        ref={panel}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-label={t(($) => $.quota.title)}
        aria-busy={busy || view === undefined}
        aria-hidden={!effectiveOpen}
        inert={!effectiveOpen}
        className={styles.popover}
      >
        <div className={styles.popoverHeader}>
          <div className={styles.popoverTitleGroup}>
            <span className={styles.popoverTitle}>{t(($) => $.quota.title)}</span>
            <span className={styles.popoverSubtitle}>{connection.name}</span>
          </div>
          <Tooltip
            content={
              busy ? ai(($) => $.usagePage.quota.refreshing) : ai(($) => $.usagePage.quota.refresh)
            }
          >
            <RefreshButton
              busy={busy}
              aria-label={t(($) => $.quota.refresh)}
              onClick={() => refreshRef.current()}
            />
          </Tooltip>
        </div>

        {view === undefined ? (
          <LoadingRegion
            pending
            label={ai(($) => $.usagePage.quota.loading)}
            fallback={
              <div className={styles.skeletonList} aria-hidden="true">
                {[0, 1].map((index) => (
                  <div className={styles.window} key={index}>
                    <div className={styles.reading}>
                      <span className={styles.skeletonLabel}>
                        <Skeleton />
                      </span>
                      <span className={styles.skeletonValue}>
                        <Skeleton />
                      </span>
                    </div>
                    <span className={styles.skeletonMeter}>
                      <Skeleton />
                    </span>
                  </div>
                ))}
              </div>
            }
          />
        ) : (
          status !== 'OK' && <p className={styles.hint}>{statusText}</p>
        )}

        {windows.map((window) => (
          <div
            className={styles.window}
            key={window.key + ':' + (window.model ?? '')}
            data-low={
              (window.remainingPercent !== null && window.remainingPercent <= 20) || undefined
            }
          >
            <div className={styles.reading}>
              <span>{windowLabel(window.key, window.label)}</span>
              <strong>
                {window.unlimited
                  ? ai(($) => $.usagePage.quota.unlimited)
                  : window.remainingPercent === null
                    ? ai(($) => $.usagePage.quota.unknown)
                    : ai(($) => $.usagePage.quota.remaining, {
                        percent: Math.round(window.remainingPercent * 10) / 10,
                      })}
              </strong>
            </div>
            {!window.unlimited && window.remainingPercent !== null && (
              <progress
                className={styles.meter}
                max={100}
                value={window.remainingPercent}
                aria-label={windowLabel(window.key, window.label)}
              />
            )}
            {window.model && <p className={styles.hint}>{window.model}</p>}
            {window.resetsAt && (
              <p className={styles.hint}>
                <QuotaCountdown value={window.resetsAt} active={effectiveOpen} />
              </p>
            )}
          </div>
        ))}

        {balances.map((balance) => (
          <div key={balance.currency} className={styles.window}>
            <div className={styles.reading}>
              <span>{t(($) => $.quota.balance)}</span>
              <strong>
                {balance.remaining} {balance.currency}
              </strong>
            </div>
            {balance.granted !== null && (
              <p className={styles.hint}>
                {t(($) => $.quota.granted, {
                  amount: balance.granted,
                  currency: balance.currency,
                })}
              </p>
            )}
            {balance.paid !== null && (
              <p className={styles.hint}>
                {t(($) => $.quota.paid, { amount: balance.paid, currency: balance.currency })}
              </p>
            )}
          </div>
        ))}

        {view?.provider === 'kimi' && (
          <p className={styles.hint}>{ai(($) => $.usagePage.quota.providerNote.kimi)}</p>
        )}
        {view?.stale && <p className={styles.hint}>{ai(($) => $.usagePage.quota.stale)}</p>}
        {view?.consoleUrl && (
          <a className={styles.consoleLink} href={view.consoleUrl} target="_blank" rel="noreferrer">
            {ai(($) => $.usagePage.quota.consoleEntry)}
          </a>
        )}
      </div>
    </>
  )
}

export function JioQuotaIndicator({
  userId,
  source,
  connection,
  disabled = false,
}: {
  userId: string
  source: 'BUILTIN' | 'BYOK'
  connection?: AiChannelConnection
  disabled?: boolean
}) {
  if (!userId) return null
  if (source === 'BUILTIN') return <OfficialPointsBadge userId={userId} />
  if (!connection?.keySaved) return null
  return (
    <PersonalQuotaPopover
      key={connection.id}
      userId={userId}
      connection={connection}
      disabled={disabled}
    />
  )
}
