import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import {
  announceAiPlanRefresh,
  claimDailyBonus,
  loadPointsLedger,
  type DailyPointUsage,
  type PointGrantItem,
  type PointGrantStatus,
  type PointsLedger,
  subscribeAiPlan,
  syncAiPlanCache,
} from '@/shared/account/aiPlan'
import { tierName } from '@/shared/account/labels'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { date } from '@/shared/lib/date'
import { usePullRefresh } from '@/shared/lib/pageRefresh'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { RedeemCodeDialog } from '@/shared/account/RedeemCodeDialog'
import styles from './AiPointsPage.module.css'

type PointsTab = 'all' | 'daily' | 'official' | 'usage'

function ExpiryCountdown({ value }: { value: string }) {
  const { t } = useTranslation('ai')
  const [now, setNow] = useState(Date.now)
  const timestamp = Date.parse(value)

  useEffect(() => {
    if (!Number.isFinite(timestamp)) return
    const update = () => {
      if (!document.hidden) setNow(Date.now())
    }
    update()
    const timer = window.setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timestamp])

  if (!Number.isFinite(timestamp)) return null
  const remainingMinutes = Math.max(0, Math.ceil((timestamp - now) / 60000))
  const days = Math.floor(remainingMinutes / 1440)
  const hours = Math.floor(remainingMinutes / 60) % 24
  const minutes = remainingMinutes % 60
  const text =
    remainingMinutes === 0
      ? t(($) => $.pointsPage.expiry.soon)
      : days > 0
        ? t(($) => $.pointsPage.expiry.days, { days, hours })
        : hours > 0
          ? t(($) => $.pointsPage.expiry.hours, { hours, minutes })
          : t(($) => $.pointsPage.expiry.minutes, { minutes })

  return (
    <time className={styles.countdown} dateTime={value}>
      {text}
    </time>
  )
}

function grantTitle(item: PointGrantItem, t: TFunction<'ai'>, cycleDays: number): string {
  if (item.type === 'FREE_WELCOME') {
    if (item.grantKey === 'direct_welcome') {
      return t(($) => $.pointsPage.grantTypes.directWelcome)
    }
    return t(($) => $.pointsPage.grantTypes.welcome)
  }
  if (item.type === 'TOPUP_PACK') {
    const parts = item.grantKey.split(':')
    const mask = parts[1] ?? ''
    return mask
      ? t(($) => $.pointsPage.grantTypes.topupWithMask, { mask })
      : t(($) => $.pointsPage.grantTypes.topup)
  }
  if (item.type === 'DAILY_BONUS') {
    const day = item.grantKey.startsWith('daily:') ? item.grantKey.slice('daily:'.length) : ''
    return day
      ? t(($) => $.pointsPage.grantTypes.dailyWithDate, { date: day })
      : t(($) => $.pointsPage.grantTypes.daily)
  }
  const parts = item.grantKey.split(':')
  const isCycle = parts[0] === 'cycle'
  const tierPart = parts[1]
  const startPart = parts[2]
  const label =
    tierPart === 'MEMBER'
      ? 'Go'
      : tierPart === 'PREMIUM'
        ? 'Plus'
        : t(($) => $.pointsPage.grantTypes.monthlyFallback)
  if (isCycle) {
    return startPart
      ? t(($) => $.pointsPage.grantTypes.cycleWithTierDate, {
          tier: label,
          days: cycleDays,
          date: startPart,
        })
      : t(($) => $.pointsPage.grantTypes.cycleWithTier, { tier: label, days: cycleDays })
  }
  return startPart
    ? t(($) => $.pointsPage.grantTypes.monthlyWithTierDate, { tier: label, date: startPart })
    : t(($) => $.pointsPage.grantTypes.monthlyWithTier, { tier: label })
}

function grantStatusLabel(status: PointGrantStatus, t: TFunction<'ai'>): string {
  switch (status) {
    case 'ACTIVE':
      return t(($) => $.pointsPage.statuses.ACTIVE)
    case 'DEPLETED':
      return t(($) => $.pointsPage.statuses.DEPLETED)
    case 'EXPIRED':
      return t(($) => $.pointsPage.statuses.EXPIRED)
    case 'INACTIVE':
      return t(($) => $.pointsPage.statuses.INACTIVE)
  }
}

function progressTone(remaining: number, total: number, status?: PointGrantStatus) {
  if (status && status !== 'ACTIVE') return 'muted'
  if (total <= 0) return 'normal'
  if (remaining <= 0) return 'empty'
  const consumedRatio = (total - remaining) / total
  return consumedRatio >= 0.8 ? 'low' : 'normal'
}

function formatDayDate(day: string, locale: ReturnType<typeof getLocale>) {
  return formatDate(`${day}T00:00:00+08:00`, locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function PointsLoadingSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion
      pending
      label={label}
      fallback={
        <div className={styles.loadingStack} aria-hidden="true">
          <div className={styles.panel}>
            <div className={styles.loadingTop}>
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
            <div className={styles.loadingPools}>
              <Skeleton shape="rectangle" />
              <Skeleton shape="rectangle" />
            </div>
          </div>
          <div className={styles.panel}>
            <Skeleton />
            <div className={styles.loadingRows}>
              <Skeleton shape="rectangle" />
              <Skeleton shape="rectangle" />
              <Skeleton shape="rectangle" />
            </div>
          </div>
        </div>
      }
    />
  )
}

function PoolProgressCard({
  title,
  subtitle,
  used,
  total,
  remaining,
  tone,
  meta,
  locale,
  t,
}: {
  title: string
  subtitle: string
  used: number
  total: number
  remaining: number
  tone: 'normal' | 'low' | 'empty' | 'muted'
  meta?: React.ReactNode
  locale: ReturnType<typeof getLocale>
  t: TFunction<'ai'>
}) {
  const percentUsed = total > 0 ? Math.round((used / total) * 100) : 0
  return (
    <div className={styles.poolCard} data-tone={tone}>
      <div className={styles.poolHead}>
        <div>
          <h3 className={styles.poolTitle}>{title}</h3>
          <p className={styles.poolSubtitle}>{subtitle}</p>
        </div>
        <span className={styles.poolPercent}>
          {t(($) => $.pointsPage.pools.consumedPercent, { percent: percentUsed })}
        </span>
      </div>
      <div className={styles.meterTrack} data-tone={tone}>
        <progress
          className={styles.meter}
          max={Math.max(total, 1)}
          value={total > 0 ? used : 0}
          aria-label={t(($) => $.pointsPage.pools.progressAria, {
            title,
            used: formatNumber(used, locale),
            total: formatNumber(total, locale),
          })}
        />
      </div>
      <div className={styles.poolFacts}>
        <span>
          {t(($) => $.pointsPage.pools.consumedRatio, {
            used: formatNumber(used, locale),
            total: formatNumber(total, locale),
          })}
        </span>
        <strong>
          {t(($) => $.pointsPage.pools.remainingValue, {
            remaining: formatNumber(remaining, locale),
          })}
        </strong>
      </div>
      {meta && <div className={styles.poolMeta}>{meta}</div>}
    </div>
  )
}

function GrantListRow({
  item,
  cycleDays,
  locale,
  t,
}: {
  item: PointGrantItem
  cycleDays: number
  locale: ReturnType<typeof getLocale>
  t: TFunction<'ai'>
}) {
  const tone = progressTone(item.remaining, item.amount, item.status)
  const percentUsed = item.amount > 0 ? Math.round((item.used / item.amount) * 100) : 0
  const title = grantTitle(item, t, cycleDays)

  return (
    <li className={styles.grantRow} data-status={item.status}>
      <div className={styles.grantHead}>
        <div className={styles.grantTitleGroup}>
          <strong className={styles.grantTitle}>{title}</strong>
          <span className={styles.statusTag} data-status={item.status}>
            {grantStatusLabel(item.status, t)}
          </span>
        </div>
        <div className={styles.grantNumbers}>
          <span className={styles.grantAmount}>+{formatNumber(item.amount, locale)}</span>
          <span className={styles.grantRemaining}>
            {t(($) => $.pointsPage.list.remainingShort, {
              remaining: formatNumber(item.remaining, locale),
            })}
          </span>
        </div>
      </div>

      <div className={styles.grantProgress}>
        <div className={styles.meterTrack} data-tone={tone}>
          <progress
            className={styles.meter}
            max={Math.max(item.amount, 1)}
            value={item.used}
            aria-label={t(($) => $.pointsPage.pools.progressAria, {
              title,
              used: formatNumber(item.used, locale),
              total: formatNumber(item.amount, locale),
            })}
          />
        </div>
        <span className={styles.grantProgressText}>
          {t(($) => $.pointsPage.list.consumedSummary, {
            used: formatNumber(item.used, locale),
            total: formatNumber(item.amount, locale),
            percent: percentUsed,
          })}
        </span>
      </div>

      <dl className={styles.grantMeta}>
        <div>
          <dt>{t(($) => $.pointsPage.list.grantedAt)}</dt>
          <dd>{date(item.createdAt)}</dd>
        </div>
        <div>
          <dt>{t(($) => $.pointsPage.list.expiresAt)}</dt>
          <dd>
            {item.expiresAt === null ? (
              t(($) => $.pointsPage.list.neverExpires)
            ) : (
              <span className={styles.expiryValue}>
                <span>{date(item.expiresAt)}</span>
                {item.status === 'ACTIVE' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <ExpiryCountdown value={item.expiresAt} />
                  </>
                )}
              </span>
            )}
          </dd>
        </div>
      </dl>
    </li>
  )
}

function DailyUsageRow({
  item,
  locale,
  t,
}: {
  item: DailyPointUsage
  locale: ReturnType<typeof getLocale>
  t: TFunction<'ai'>
}) {
  const inputDisplay = item.inputTokens === null ? '—' : formatNumber(item.inputTokens, locale)
  const outputDisplay = item.outputTokens === null ? '—' : formatNumber(item.outputTokens, locale)

  return (
    <li className={styles.usageRow}>
      <div className={styles.usageHead}>
        <strong className={styles.usageDate}>{formatDayDate(item.date, locale)}</strong>
        <span className={styles.usagePoints}>-{formatNumber(item.points, locale)}</span>
      </div>
      <dl className={styles.usageFacts}>
        <div>
          <dt>{t(($) => $.pointsPage.usageList.calls)}</dt>
          <dd>
            {t(($) => $.pointsPage.usageList.callsValue, {
              total: formatNumber(item.attempts, locale),
              fast: formatNumber(item.fastAttempts, locale),
            })}
          </dd>
        </div>
        <div>
          <dt>{t(($) => $.pointsPage.usageList.tokens)}</dt>
          <dd>
            {inputDisplay} / {outputDisplay}
          </dd>
        </div>
      </dl>
    </li>
  )
}

export function AiPointsPage() {
  const { t } = useTranslation('ai')
  const { t: commonText } = useTranslation('common')
  const locale = getLocale()
  const toast = useToast()
  const overviewReveal = useReveal<HTMLElement>()
  const recordsReveal = useReveal<HTMLElement>()

  const [ledger, setLedger] = useState<PointsLedger>()
  const [error, setError] = useState<ErrorDescription>()
  const [tab, setTab] = useState<PointsTab>('all')
  const [claiming, setClaiming] = useState(false)
  const [redeemOpen, setRedeemOpen] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const claimAbort = useRef<AbortController | null>(null)

  useErrorNotification('ai-points', error)

  const refreshLedger = useCallback(async (signal?: AbortSignal) => {
    const data = await loadPointsLedger(signal)
    if (!signal?.aborted) {
      setLedger(data)
      setError(undefined)
      syncAiPlanCache(data.plan)
    }
  }, [])
  const syncLedger = useEffectEvent((signal: AbortSignal) => {
    void loadPointsLedger(signal)
      .then((data) => {
        if (!signal.aborted) {
          setLedger(data)
          setError(undefined)
          syncAiPlanCache(data.plan)
        }
      })
      .catch(() => {})
  })

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void loadPointsLedger(abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) {
          setLedger(data)
          setError(undefined)
          syncAiPlanCache(data.plan)
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) {
          setError(describeError(failure))
        }
      })
    return () => {
      abort.abort()
      claimAbort.current?.abort()
    }
  }, [])

  useEffect(() => {
    return subscribeAiPlan((nextPlan) => {
      if (nextPlan) {
        setLedger((current) => (current ? { ...current, plan: nextPlan } : current))
        return
      }
      const abort = controller.current
      if (abort && !abort.signal.aborted) {
        syncLedger(abort.signal)
      }
    })
  }, [])

  usePullRefresh(async () => {
    const abort = controller.current
    if (!abort || abort.signal.aborted) return
    try {
      await refreshLedger(abort.signal)
    } catch (failure: unknown) {
      if (!abort.signal.aborted) setError(describeError(failure))
    }
  })

  async function handleClaimDaily() {
    if (claiming) return
    setClaiming(true)
    setError(undefined)
    const abort = new AbortController()
    claimAbort.current = abort
    try {
      const result = await claimDailyBonus(abort.signal)
      if (abort.signal.aborted) return
      announceAiPlanRefresh(result.plan)
      await refreshLedger(abort.signal)
      if (!abort.signal.aborted && result.grantedPoints > 0) {
        toast.show({
          id: 'daily-checkin-success',
          tone: 'success',
          title: t(($) => $.plan.claimedDailyToast, {
            points: formatNumber(result.grantedPoints, locale),
          }),
        })
      }
    } catch (failure: unknown) {
      if (!abort.signal.aborted) {
        setError(describeError(failure))
      }
    } finally {
      if (claimAbort.current === abort) {
        claimAbort.current = null
      }
      if (!abort.signal.aborted) {
        setClaiming(false)
      }
    }
  }

  const plan = ledger?.plan
  const billing = ledger?.billing
  const totalAvailable = plan?.totalPoints ?? 0
  const baseTotal = plan ? Math.max(plan.baseTotalPoints ?? 0, plan.baseRemainingPoints ?? 0) : 0
  const baseRemaining = plan?.baseRemainingPoints ?? 0
  const baseUsed = Math.max(0, baseTotal - baseRemaining)

  const activeDailyGrants = (ledger?.grants ?? []).filter(
    (item) => item.type === 'DAILY_BONUS' && item.status === 'ACTIVE',
  )
  const dailyPoolTotal = activeDailyGrants.reduce((sum, item) => sum + item.amount, 0)
  const dailyPoolRemaining =
    activeDailyGrants.length > 0
      ? activeDailyGrants.reduce((sum, item) => sum + item.remaining, 0)
      : (plan?.dailyRemainingPoints ?? 0)
  const dailyPoolUsed = Math.max(0, dailyPoolTotal - dailyPoolRemaining)

  const topupGrants = (ledger?.grants ?? []).filter((item) => item.type === 'TOPUP_PACK')
  const topupPoolTotal = topupGrants.reduce((sum, item) => sum + item.amount, 0)
  const topupPoolRemaining =
    topupGrants.length > 0
      ? topupGrants.reduce((sum, item) => sum + item.remaining, 0)
      : (plan?.topupRemainingPoints ?? 0)
  const topupPoolUsed = Math.max(0, topupPoolTotal - topupPoolRemaining)

  const filteredGrants = (ledger?.grants ?? []).filter((item) => {
    if (tab === 'daily') return item.type === 'DAILY_BONUS'
    if (tab === 'official') return item.type !== 'DAILY_BONUS'
    return true
  })

  return (
    <Shell wide>
      <PageHeader
        back={<BackLink to="/account#ai" label={t(($) => $.pointsPage.back)} />}
        title={t(($) => $.pointsPage.title)}
        description={t(($) => $.pointsPage.intro)}
        actions={
          ledger && (
            <div className={styles.headerActions}>
              {plan?.dailyClaimable && (
                <LoadingButton
                  type="button"
                  variant="primary"
                  width="auto"
                  busy={claiming}
                  busyLabel={t(($) => $.plan.claimingDailyBonus)}
                  onClick={() => void handleClaimDaily()}
                >
                  {t(($) => $.plan.claimDailyBonus, {
                    grant: formatNumber(plan.dailyGrantPoints, locale),
                  })}
                </LoadingButton>
              )}
              {!plan?.admin && (
                <>
                  <Button variant="secondary" width="auto" onClick={() => setRedeemOpen(true)}>
                    {t(($) => $.pointsPage.redeemCode)}
                  </Button>
                  <ButtonLink variant="secondary" width="auto" to="/membership">
                    {t(($) => $.plan.upgrade)}
                    <ArrowIcon direction="up-right" />
                  </ButtonLink>
                </>
              )}
            </div>
          )
        }
      />

      <div className={styles.page}>
        {!ledger && !error && <PointsLoadingSkeleton label={t(($) => $.pointsPage.loading)} />}
        {!ledger && error && (
          <p className={styles.unavailable}>{t(($) => $.pointsPage.unavailable)}</p>
        )}

        {ledger && plan && billing && (
          <>
            <section
              ref={overviewReveal}
              className={styles.panel}
              aria-labelledby="ai-points-overview-title"
            >
              <div className={styles.hero}>
                <div className={styles.heroBalance}>
                  <div className={styles.heroEyebrowRow}>
                    <h2 id="ai-points-overview-title" className={styles.eyebrow}>
                      {t(($) => $.pointsPage.overview.eyebrow)}
                    </h2>
                    <span className={styles.tierBadge} data-admin={plan.admin || undefined}>
                      {plan.admin ? commonText(($) => $.header.admin) : tierName(plan.tier)}
                    </span>
                  </div>
                  <div className={styles.heroReading}>
                    <strong
                      className={styles.heroFigure}
                      data-empty={plan.usesPoints && totalAvailable <= 0 ? 'true' : undefined}
                    >
                      {plan.admin
                        ? '∞'
                        : plan.usesPoints
                          ? formatNumber(totalAvailable, locale)
                          : '—'}
                    </strong>
                    {plan.usesPoints && (
                      <span className={styles.heroUnit}>{t(($) => $.pointsPage.unit)}</span>
                    )}
                  </div>
                  <p className={styles.heroNote}>
                    {plan.admin
                      ? t(($) => $.plan.adminNote)
                      : !plan.usesPoints
                        ? t(($) => $.plan.directNote)
                        : plan.nextDailyExpiryAt
                          ? t(($) => $.pointsPage.overview.nextExpiryHint, {
                              time: date(plan.nextDailyExpiryAt),
                            })
                          : t(($) => $.plan.pointsNote)}
                  </p>
                </div>

                {plan.usesPoints && (
                  <dl className={styles.heroSummary}>
                    <div>
                      <dt>
                        {plan.tier === 'FREE'
                          ? t(($) => $.plan.baseQuota)
                          : plan.tier === 'DIRECT'
                            ? t(($) => $.plan.directEmergencyQuota)
                            : t(($) => $.plan.cycleQuota, { days: plan.cycleDays })}
                      </dt>
                      <dd>{formatNumber(baseRemaining, locale)}</dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.pointsPage.overview.dailyPoolLabel)}</dt>
                      <dd>{formatNumber(plan.dailyRemainingPoints, locale)}</dd>
                    </div>
                    {plan.topupRemainingPoints > 0 && (
                      <div>
                        <dt>{t(($) => $.plan.topupQuota)}</dt>
                        <dd>{formatNumber(plan.topupRemainingPoints, locale)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>
                        {plan.nextDailyExpiryAt
                          ? t(($) => $.pointsPage.overview.nearestExpiryLabel)
                          : plan.periodEnd
                            ? t(($) => $.plan.resets)
                            : t(($) => $.pointsPage.overview.todayStatusLabel)}
                      </dt>
                      <dd>
                        {plan.nextDailyExpiryAt ? (
                          <ExpiryCountdown value={plan.nextDailyExpiryAt} />
                        ) : plan.periodEnd ? (
                          date(plan.periodEnd)
                        ) : plan.dailyClaimable ? (
                          t(($) => $.pointsPage.overview.claimableStatus, {
                            grant: formatNumber(plan.dailyGrantPoints, locale),
                          })
                        ) : (
                          t(($) => $.pointsPage.overview.claimedStatus)
                        )}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {plan.usesPoints && totalAvailable <= 0 && (
                <div className={styles.exhaustedNotice} role="region" aria-live="polite">
                  <div className={styles.exhaustedCopy}>
                    <p className={styles.exhaustedTitle}>
                      {t(($) => $.pointsPage.exhausted.title)}
                    </p>
                    <p className={styles.exhaustedBody}>
                      {t(($) => $.pointsPage.exhausted.description)}
                    </p>
                  </div>
                  <div className={styles.exhaustedActions}>
                    {plan.dailyClaimable && (
                      <LoadingButton
                        type="button"
                        variant="primary"
                        width="auto"
                        busy={claiming}
                        busyLabel={t(($) => $.plan.claimingDailyBonus)}
                        onClick={() => void handleClaimDaily()}
                      >
                        {t(($) => $.plan.claimDailyBonus, {
                          grant: formatNumber(plan.dailyGrantPoints, locale),
                        })}
                      </LoadingButton>
                    )}
                    <Button variant="secondary" width="auto" onClick={() => setRedeemOpen(true)}>
                      {t(($) => $.pointsPage.redeemCode)}
                    </Button>
                    <ButtonLink variant="secondary" width="auto" to="/membership">
                      {t(($) => $.pointsPage.exhausted.redeem)}
                    </ButtonLink>
                    <ButtonLink variant="secondary" width="auto" to="/account#ai">
                      {t(($) => $.pointsPage.exhausted.configureByok)}
                    </ButtonLink>
                  </div>
                </div>
              )}

              {plan.usesPoints && (
                <div className={styles.pools}>
                  <PoolProgressCard
                    title={
                      plan.tier === 'FREE'
                        ? t(($) => $.pointsPage.pools.welcomeTitle)
                        : plan.tier === 'DIRECT'
                          ? t(($) => $.pointsPage.pools.directTitle)
                          : t(($) => $.pointsPage.pools.cycleTitle, { days: billing.cycleDays })
                    }
                    subtitle={
                      plan.tier === 'FREE'
                        ? t(($) => $.pointsPage.pools.welcomeSubtitle)
                        : plan.tier === 'DIRECT'
                          ? t(($) => $.pointsPage.pools.directSubtitle)
                          : plan.periodStart && plan.periodEnd
                            ? t(($) => $.pointsPage.pools.monthlySubtitle, {
                                start: formatDate(plan.periodStart, locale, {
                                  dateStyle: 'medium',
                                }),
                                end: formatDate(plan.periodEnd, locale, { dateStyle: 'medium' }),
                              })
                            : t(($) => $.pointsPage.pools.cycleSubtitleFallback, {
                                days: billing.cycleDays,
                              })
                    }
                    used={baseUsed}
                    total={baseTotal}
                    remaining={baseRemaining}
                    tone={progressTone(baseRemaining, baseTotal)}
                    meta={
                      plan.periodEnd ? (
                        <span>
                          {t(($) => $.pointsPage.pools.resetAt, { time: date(plan.periodEnd) })}
                        </span>
                      ) : (
                        <span>{t(($) => $.pointsPage.pools.permanentNote)}</span>
                      )
                    }
                    locale={locale}
                    t={t}
                  />

                  <PoolProgressCard
                    title={t(($) => $.pointsPage.pools.dailyTitle, { days: billing.dailyTtlDays })}
                    subtitle={t(($) => $.pointsPage.pools.dailySubtitle, {
                      grant: formatNumber(plan.dailyGrantPoints, locale),
                      days: billing.dailyTtlDays,
                    })}
                    used={dailyPoolUsed}
                    total={dailyPoolTotal}
                    remaining={dailyPoolRemaining}
                    tone={
                      dailyPoolTotal === 0
                        ? 'muted'
                        : progressTone(dailyPoolRemaining, dailyPoolTotal)
                    }
                    meta={
                      plan.nextDailyExpiryAt ? (
                        <span className={styles.expiryValue}>
                          <span>
                            {t(($) => $.pointsPage.pools.nextBatchExpiry, {
                              time: date(plan.nextDailyExpiryAt),
                            })}
                          </span>
                          <span aria-hidden="true">·</span>
                          <ExpiryCountdown value={plan.nextDailyExpiryAt} />
                        </span>
                      ) : (
                        <span>
                          {plan.dailyClaimable
                            ? t(($) => $.pointsPage.pools.emptyClaimable)
                            : t(($) => $.pointsPage.pools.emptyClaimed)}
                        </span>
                      )
                    }
                    locale={locale}
                    t={t}
                  />
                  {(topupGrants.length > 0 || plan.topupRemainingPoints > 0) && (
                    <PoolProgressCard
                      title={t(($) => $.pointsPage.pools.topupTitle)}
                      subtitle={t(($) => $.pointsPage.pools.topupSubtitle)}
                      used={topupPoolUsed}
                      total={Math.max(topupPoolTotal, topupPoolRemaining)}
                      remaining={topupPoolRemaining}
                      tone={
                        topupPoolRemaining <= 0
                          ? 'muted'
                          : progressTone(topupPoolRemaining, Math.max(topupPoolTotal, 1))
                      }
                      meta={<span>{t(($) => $.pointsPage.pools.topupNote)}</span>}
                      locale={locale}
                      t={t}
                    />
                  )}
                </div>
              )}

              <div className={styles.rulesGrid}>
                <div className={styles.ruleItem}>
                  <h3>{t(($) => $.pointsPage.rules.officialTitle)}</h3>
                  <p>
                    {t(($) => $.pointsPage.rules.officialBody, {
                      days: billing.dailyTtlDays,
                      cycleDays: billing.cycleDays,
                    })}
                  </p>
                </div>
                <div className={styles.ruleItem}>
                  <h3>{t(($) => $.pointsPage.rules.fefoTitle)}</h3>
                  <p>{t(($) => $.pointsPage.rules.fefoBody)}</p>
                </div>
                <div className={styles.ruleItem}>
                  <h3>{t(($) => $.pointsPage.rules.billingTitle)}</h3>
                  <p>
                    {t(($) => $.pointsPage.rules.billingBody, {
                      fast: formatNumber(billing.fastFixedPoints, locale),
                      input: formatNumber(billing.inputPer1k, locale),
                      output: formatNumber(billing.outputPer1k, locale),
                      min: formatNumber(billing.minPerRequest, locale),
                    })}
                  </p>
                </div>
              </div>
            </section>

            <section
              ref={recordsReveal}
              className={styles.panel}
              aria-labelledby="ai-points-records-title"
            >
              <div className={styles.recordsHeader}>
                <div>
                  <h2 id="ai-points-records-title">{t(($) => $.pointsPage.records.title)}</h2>
                  <p>{t(($) => $.pointsPage.records.intro, { tz: ledger.timeZone })}</p>
                </div>
                <SegmentedControl
                  label={t(($) => $.pointsPage.records.title)}
                  value={tab}
                  options={[
                    { value: 'all', label: t(($) => $.pointsPage.tabs.all) },
                    { value: 'daily', label: t(($) => $.pointsPage.tabs.daily) },
                    { value: 'official', label: t(($) => $.pointsPage.tabs.official) },
                    { value: 'usage', label: t(($) => $.pointsPage.tabs.usage) },
                  ]}
                  onChange={(value) => setTab(value as PointsTab)}
                  variant="option"
                />
              </div>

              {tab === 'usage' ? (
                ledger.dailyUsage.length === 0 ? (
                  <p className={styles.empty}>{t(($) => $.pointsPage.empty.usage)}</p>
                ) : (
                  <ul className={styles.recordsList}>
                    {ledger.dailyUsage.map((item) => (
                      <DailyUsageRow key={item.date} item={item} locale={locale} t={t} />
                    ))}
                  </ul>
                )
              ) : filteredGrants.length === 0 ? (
                <p className={styles.empty}>
                  {tab === 'daily'
                    ? t(($) => $.pointsPage.empty.daily)
                    : tab === 'official'
                      ? t(($) => $.pointsPage.empty.official)
                      : t(($) => $.pointsPage.empty.all)}
                </p>
              ) : (
                <ul className={styles.recordsList}>
                  {filteredGrants.map((item) => (
                    <GrantListRow
                      key={item.id}
                      item={item}
                      cycleDays={billing.cycleDays}
                      locale={locale}
                      t={t}
                    />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      {redeemOpen && (
        <RedeemCodeDialog
          open
          initialMode="points"
          allowModeSwitch={false}
          onClose={() => setRedeemOpen(false)}
          onPointsRedeemed={(result) => {
            setRedeemOpen(false)
            announceAiPlanRefresh(result.plan)
            const abort = controller.current
            if (abort && !abort.signal.aborted) {
              void refreshLedger(abort.signal)
            }
            toast.show({
              id: 'points-redeemed',
              tone: 'success',
              title: t(($) => $.pointsPage.redeemedToast, {
                points: formatNumber(result.grantedPoints, locale),
              }),
            })
          }}
        />
      )}
    </Shell>
  )
}
