import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { useAnimatedNumber } from '@/shared/ui/useAnimatedNumber'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type AiPlan,
  announceAiPlanRefresh,
  claimDailyBonus,
  subscribeAiPlan,
  syncAiPlanCache,
} from '@/shared/account/aiPlan'
import { updateAiChannelSelection, writeAiChannels } from '@/shared/jio/aiChannels'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { ConnectionMark } from './ConnectionMark'
import { OfficialChannelQuota } from './OfficialChannelQuota'
import type { QuotaView } from './aiUsage'
import { useOfficialQuotas } from './useOfficialQuotas'
import { AiOutputSettings } from './AiOutputSettings'
import { AiPermissionSettings } from './AiPermissionSettings'
import { ServiceList, ServiceListItem, ServiceIconButton } from '@/shared/ui/ServiceList'
import { connectionName } from './presetNames'
import welcomeStyles from './OAuth.module.css'
import styles from './AiSettings.module.css'

type Source = 'BUILTIN' | 'BYOK'
type Selection = { source: Source; connectionId: string | null }
export type Protocol = 'CHAT_COMPLETIONS' | 'RESPONSES' | 'ANTHROPIC_MESSAGES'
export type Connection = {
  id: string
  name: string
  baseUrl: string
  model: string
  keySaved: boolean
  checkedAt: string | null
  checkedModel: string | null
  checkDurationMs: number | null
  icon: string | null
  provider: string
  protocol: Protocol
  modelCatalogUrl: string | null
  visionSupported?: boolean
  visionCheckedAt?: string | null
}
export type ModelOption = {
  id: string
  name: string
  protocol: Protocol | null
  baseUrl: string | null
}
export type Preset = {
  id: string
  provider: string
  name: string
  baseUrl: string
  protocol: Protocol
  modelCatalogUrl: string | null
}
export type Plan = AiPlan
export type Settings = {
  selection: Selection
  builtin: { enabled: boolean; name: string; model: string; visionSupported?: boolean }
  connections: Connection[]
  presets: Preset[]
  plan: Plan
}
type Action = 'select' | 'delete' | 'claim'

export function SubmitContent({ label }: { label: string }) {
  return (
    <ArrowButtonContent
      direction="right"
      label={label}
      className={welcomeStyles.submitContent}
      iconClassName={welcomeStyles.submitArrow}
      strokeWidth="2.4"
    />
  )
}

function QuotaDialIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.2 17.8a8.4 8.4 0 1 1 13.6 0"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M12 13.2 14.4 8.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="13.2" r="1.7" fill="currentColor" />
    </svg>
  )
}

function ConnectionQuotaPopover({
  active,
  id,
  name,
  view,
  busy,
  onRefresh,
}: {
  active: boolean
  id: string
  name: string
  view: QuotaView | null | undefined
  busy: boolean
  onRefresh: (id: string) => void
}) {
  const { t } = useTranslation('ai')
  const { t: official } = useTranslation('officialAi')
  const panelId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  if (!active && open) {
    setOpen(false)
  }
  const effectiveOpen = open && active

  const position = useCallback(() => {
    const button = trigger.current
    const menu = panel.current
    if (!button || !menu || !menu.matches(':popover-open')) return
    const rect = button.getBoundingClientRect()
    if (!rect.width || !rect.height) {
      menu.hidePopover()
      return
    }
    const width = Math.min(336, window.innerWidth - 24)
    const above = rect.top - 16
    const below = window.innerHeight - rect.bottom - 16
    const top = below < Math.min(260, above) && above > below
    menu.dataset.side = top ? 'top' : 'bottom'
    menu.style.setProperty('--quota-width', width + 'px')
    menu.style.setProperty(
      '--quota-height',
      Math.max(120, Math.min(380, top ? above : below)) + 'px',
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
      if (typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) {
        menu.hidePopover()
      }
      return
    }
    if (typeof menu.showPopover === 'function' && !menu.matches(':popover-open')) {
      menu.showPopover()
    }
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
      const target = event.target
      if (target instanceof Element && target.closest('[data-scrollbar-track], [role="tooltip"]')) {
        return
      }
      if (
        target instanceof Node &&
        !trigger.current?.contains(target) &&
        !panel.current?.contains(target)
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

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.quotaTrigger}
        aria-label={official(($) => $.quota.channel, { name })}
        aria-expanded={effectiveOpen}
        aria-controls={panelId}
        aria-haspopup="dialog"
        data-open={effectiveOpen || undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <QuotaDialIcon />
        <span>{t(($) => $.quotaCheck)}</span>
      </button>
      <div
        ref={panel}
        id={panelId}
        popover="manual"
        className={styles.quotaPopover}
        role="dialog"
        aria-label={official(($) => $.quota.channel, { name })}
        aria-hidden={!effectiveOpen || undefined}
      >
        <OfficialChannelQuota
          compact
          id={id}
          name={name}
          view={view}
          busy={busy}
          onRefresh={onRefresh}
        />
      </div>
    </>
  )
}

const STADIUM_STRAIGHT = 108
const STADIUM_HALF = 54
const STADIUM_RADIUS = 62
const STADIUM_ARC = Math.PI * STADIUM_RADIUS
const STADIUM_PERIMETER = 2 * STADIUM_STRAIGHT + 2 * STADIUM_ARC
const STADIUM_TRACK_PATH = 'M 140 24 L 194 24 A 62 62 0 0 1 194 148 L 86 148 A 62 62 0 0 1 86 24 Z'
const STADIUM_INNER_PATH = 'M 140 34 L 194 34 A 52 52 0 0 1 194 138 L 86 138 A 52 52 0 0 1 86 34 Z'

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}

function getStadiumPoint(percent: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, percent))
  let dist = (clamped / 100) * STADIUM_PERIMETER

  if (dist <= STADIUM_HALF) {
    return { x: roundCoord(140 + dist), y: 24 }
  }
  dist -= STADIUM_HALF

  if (dist <= STADIUM_ARC) {
    const theta = -Math.PI / 2 + dist / STADIUM_RADIUS
    return {
      x: roundCoord(194 + STADIUM_RADIUS * Math.cos(theta)),
      y: roundCoord(86 + STADIUM_RADIUS * Math.sin(theta)),
    }
  }
  dist -= STADIUM_ARC

  if (dist <= STADIUM_STRAIGHT) {
    return { x: roundCoord(194 - dist), y: 148 }
  }
  dist -= STADIUM_STRAIGHT

  if (dist <= STADIUM_ARC) {
    const theta = Math.PI / 2 + dist / STADIUM_RADIUS
    return {
      x: roundCoord(86 + STADIUM_RADIUS * Math.cos(theta)),
      y: roundCoord(86 + STADIUM_RADIUS * Math.sin(theta)),
    }
  }
  dist -= STADIUM_ARC

  return { x: roundCoord(86 + dist), y: 24 }
}

function PlanQuotaChart({
  label,
  remaining,
  used,
  total,
  usedLabel,
  totalLabel,
}: {
  label: string
  remaining: number | null
  used: number
  total: number | null
  usedLabel: string
  totalLabel: string
}) {
  const { t } = useTranslation('ai')
  const locale = getLocale()
  const [focus, setFocus] = useState<'used' | 'total' | null>(null)
  const unlimited = total === null || remaining === null
  const percent = unlimited
    ? 100
    : total > 0
      ? Math.max(0, Math.min(100, (remaining / total) * 100))
      : 0
  const roundedPercent = Math.round(percent)
  const tone = unlimited ? 'unlimited' : remaining <= 0 ? 'empty' : percent <= 20 ? 'low' : 'normal'
  const animatedRemaining = useAnimatedNumber(remaining ?? 0, 640, 0)
  const animatedArc = useAnimatedNumber(percent, 680, 1)
  const usedArc = Math.max(0, 100 - animatedArc)
  const showPacer = !unlimited && animatedArc > 0.5 && animatedArc < 99.8
  const pacer = showPacer ? getStadiumPoint(animatedArc) : null
  const ariaLabel = unlimited
    ? `${label}，${t(($) => $.plan.unlimitedQuota)}`
    : t(($) => $.plan.quotaAria, {
        label,
        remaining: formatNumber(remaining, locale),
        total: formatNumber(total, locale),
      })

  return (
    <div className={styles.quotaChamber} data-focus={focus ?? undefined} data-tone={tone}>
      <div className={styles.stadiumWrap}>
        <svg className={styles.stadiumSvg} viewBox="0 0 280 172" role="img" aria-label={ariaLabel}>
          <path className={styles.stadiumInner} d={STADIUM_INNER_PATH} aria-hidden="true" />
          <g className={styles.stadiumGates} aria-hidden="true">
            <line className={styles.stadiumGateStart} x1={138} y1={9} x2={138} y2={15} />
            <line className={styles.stadiumGateStart} x1={142} y1={9} x2={142} y2={15} />
            <line className={styles.stadiumGateTick} x1={265} y1={86} x2={271} y2={86} />
            <line className={styles.stadiumGateTick} x1={140} y1={157} x2={140} y2={163} />
            <line className={styles.stadiumGateTick} x1={9} y1={86} x2={15} y2={86} />
          </g>
          <path
            className={styles.stadiumTrack}
            d={STADIUM_TRACK_PATH}
            pathLength={100}
            aria-hidden="true"
          />
          {!unlimited && usedArc > 0.2 && (
            <path
              className={styles.stadiumUsedArc}
              d={STADIUM_TRACK_PATH}
              pathLength={100}
              strokeDasharray={`${usedArc} 100`}
              strokeDashoffset={-animatedArc}
              aria-hidden="true"
            />
          )}
          <path
            className={styles.stadiumArc}
            data-tone={tone}
            data-empty={!unlimited && animatedArc <= 0.1 ? 'true' : undefined}
            d={STADIUM_TRACK_PATH}
            pathLength={100}
            strokeDasharray={`${animatedArc} 100`}
            aria-hidden="true"
          />
          {pacer && (
            <circle
              className={styles.stadiumPacer}
              data-tone={tone}
              cx={pacer.x}
              cy={pacer.y}
              r={4.5}
              aria-hidden="true"
            />
          )}
        </svg>
        <div className={styles.stadiumInfield}>
          <span className={styles.quotaLabel}>{label}</span>
          <div className={styles.quotaReading}>
            <strong className={styles.quotaFigure} data-tone={tone}>
              {unlimited ? '∞' : formatNumber(animatedRemaining, locale)}
            </strong>
            {!unlimited && (
              <span className={styles.quotaTotal}>/ {formatNumber(total, locale)}</span>
            )}
          </div>
          {unlimited ? (
            <span className={styles.quotaBadge} data-tone="unlimited">
              {t(($) => $.plan.unlimitedQuota)}
            </span>
          ) : (
            <span className={styles.quotaBadge} data-tone={tone}>
              {remaining <= 0
                ? t(($) => $.plan.depleted)
                : t(($) => $.plan.remainingPercent, { percent: roundedPercent })}
            </span>
          )}
        </div>
      </div>
      <dl className={styles.quotaBreakdown}>
        <div
          className={styles.quotaStat}
          onMouseEnter={() => {
            if (!unlimited) setFocus('used')
          }}
          onMouseLeave={() => setFocus((current) => (current === 'used' ? null : current))}
        >
          <dt>{usedLabel}</dt>
          <dd>{formatNumber(used, locale)}</dd>
        </div>
        <div
          className={styles.quotaStat}
          onMouseEnter={() => setFocus('total')}
          onMouseLeave={() => setFocus((current) => (current === 'total' ? null : current))}
        >
          <dt>{totalLabel}</dt>
          <dd>{unlimited ? t(($) => $.unlimited) : formatNumber(total, locale)}</dd>
        </div>
      </dl>
    </div>
  )
}

function AiPlanCard({
  plan,
  claiming,
  disableActions,
  onClaimDaily,
}: {
  plan: Plan
  claiming: boolean
  disableActions: boolean
  onClaimDaily: () => void
}) {
  const { t } = useTranslation('ai')
  const { t: commonText } = useTranslation('common')
  const locale = getLocale()
  const hasQuotaChart = plan.admin || plan.usesPoints
  const baseTotal = plan.baseTotalPoints ?? 0
  const baseRemaining = plan.baseRemainingPoints ?? 0
  const totalAvailable = plan.totalPoints ?? 0
  const gaugeTotal = plan.usesPoints
    ? Math.max(baseTotal + plan.dailyRemainingPoints + plan.topupRemainingPoints, totalAvailable)
    : null
  const gaugeUsed = gaugeTotal === null ? 0 : Math.max(0, gaugeTotal - totalAvailable)

  return (
    <section
      className={styles.plan}
      data-tier={plan.tier}
      data-compact={!hasQuotaChart || undefined}
      aria-labelledby="ai-plan-title"
    >
      <div className={styles.planMain}>
        <div className={styles.planHeader}>
          <div className={styles.planTop}>
            <h3 id="ai-plan-title" className={styles.planEyebrow}>
              {t(($) => $.plan.title)}
            </h3>
            {plan.admin && (
              <span className={styles.planRoleBadge}>{commonText(($) => $.header.admin)}</span>
            )}
          </div>
          <p className={styles.planTier}>{tierName(plan.tier)}</p>
          <p className={styles.planNote}>
            {plan.admin
              ? t(($) => $.plan.adminNote)
              : plan.usesPoints
                ? t(($) => $.plan.pointsNote)
                : t(($) => $.plan.directNote)}
          </p>
        </div>

        <div className={styles.planFooter}>
          <dl className={styles.planFacts}>
            {plan.usesPoints && (
              <>
                <div>
                  <dt>
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                      <path
                        d="M8 5v6M5.8 7.2h4.4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    {plan.tier === 'FREE'
                      ? t(($) => $.plan.baseQuota)
                      : plan.tier === 'DIRECT'
                        ? t(($) => $.plan.directEmergencyQuota)
                        : t(($) => $.plan.cycleQuota, { days: plan.cycleDays })}
                  </dt>
                  <dd>
                    {plan.tier === 'FREE' || plan.tier === 'DIRECT'
                      ? t(($) => $.plan.welcomeQuotaValue, {
                          remaining: formatNumber(baseRemaining, locale),
                          total: formatNumber(baseTotal, locale),
                        })
                      : t(($) => $.plan.monthlyQuotaValue, {
                          remaining: formatNumber(baseRemaining, locale),
                          total: formatNumber(baseTotal, locale),
                        })}
                  </dd>
                </div>
                {plan.topupRemainingPoints > 0 && (
                  <div>
                    <dt>
                      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <rect
                          x="2.5"
                          y="3.5"
                          width="11"
                          height="9"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M5.5 8h5M8 5.5v5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      {t(($) => $.plan.topupQuota)}
                    </dt>
                    <dd>
                      {t(($) => $.plan.topupQuotaValue, {
                        remaining: formatNumber(plan.topupRemainingPoints, locale),
                      })}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M9.2 1.8 3.8 9h4.4l-1.4 5.2L12.2 7H7.8l1.4-5.2Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {t(($) => $.plan.dailyBonus, { days: plan.dailyTtlDays })}
                  </dt>
                  <dd className={styles.dailyFactValue}>
                    <span>
                      {plan.dailyClaimable
                        ? t(($) => $.plan.dailyBonusPending, {
                            grant: formatNumber(plan.dailyGrantPoints, locale),
                            remaining: formatNumber(plan.dailyRemainingPoints, locale),
                          })
                        : t(($) => $.plan.dailyBonusClaimed, {
                            grant: formatNumber(plan.dailyGrantPoints, locale),
                            remaining: formatNumber(plan.dailyRemainingPoints, locale),
                          })}
                    </span>
                    {plan.dailyClaimable && (
                      <LoadingButton
                        type="button"
                        variant="primary"
                        size="sm"
                        width="auto"
                        busy={claiming}
                        disabled={disableActions}
                        busyLabel={t(($) => $.plan.claimingDailyBonus)}
                        onClick={onClaimDaily}
                      >
                        {t(($) => $.plan.claimDailyBonus, {
                          grant: formatNumber(plan.dailyGrantPoints, locale),
                        })}
                      </LoadingButton>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3 8h10M8 3v10"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    {t(($) => $.plan.fastBilling)}
                  </dt>
                  <dd>{t(($) => $.plan.fastBillingValue, { points: plan.fastFixedPoints })}</dd>
                </div>
              </>
            )}
            {!plan.admin && !plan.officialEnabled && (
              <div>
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M5 11 11 5" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  {t(($) => $.plan.officialChannel)}
                </dt>
                <dd>{t(($) => $.plan.officialDisabled)}</dd>
              </div>
            )}
            {plan.periodEnd && (
              <div>
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="5.8" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M8 4.8V8l2.2 1.4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  {t(($) => $.plan.resets)}
                </dt>
                <dd>{date(plan.periodEnd)}</dd>
              </div>
            )}
            <div>
              <dt>
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3 5.5h10M3 10.5h10M6 3.5v4M10 8.5v4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                {t(($) => $.plan.customChannels)}
              </dt>
              <dd data-available={plan.byokEnabled || undefined}>
                {plan.byokEnabled
                  ? plan.tier === 'DIRECT'
                    ? t(($) => $.plan.permanentAvailable)
                    : t(($) => $.plan.available)
                  : t(($) => $.plan.plusOrDirectOnly)}
              </dd>
            </div>
          </dl>
          {!plan.admin && (plan.usesPoints || !plan.byokEnabled) && (
            <div className={styles.planAction}>
              {plan.usesPoints && (
                <ButtonLink variant="secondary" width="auto" to="/account/ai/points">
                  {t(($) => $.plan.pointsDetails)}
                  <ArrowIcon direction="up-right" />
                </ButtonLink>
              )}
              {!plan.byokEnabled && (
                <ButtonLink width="auto" to="/membership">
                  {t(($) => $.plan.upgrade)}
                </ButtonLink>
              )}
            </div>
          )}
        </div>
      </div>

      {hasQuotaChart && (
        <PlanQuotaChart
          label={plan.usesPoints ? t(($) => $.plan.remainingLabel) : t(($) => $.plan.points)}
          remaining={plan.usesPoints ? totalAvailable : null}
          used={gaugeUsed}
          total={gaugeTotal}
          usedLabel={t(($) => $.plan.usedLabel)}
          totalLabel={t(($) => $.plan.totalLabel)}
        />
      )}
    </section>
  )
}

export function AiSettings({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation('ai')
  const toast = useToast()
  const { user } = useCurrentUser()
  const userId = user?.id ?? ''
  const navigate = useNavigate()
  const [settings, setSettings] = useState<Settings>()
  const [error, setError] = useState<ErrorDescription>()
  const [pendingAction, setPendingAction] = useState<Action>()
  const [selecting, setSelecting] = useState<string>()
  const [deleting, setDeleting] = useState<string>()
  const pending = useRef(false)
  const iconAttempts = useRef(new Set<string>())
  const controller = useRef<AbortController | null>(null)
  const endOperation = useEffectEvent(() => onBusyChange(false))
  const refreshSettings = useEffectEvent((signal: AbortSignal) => reload(signal))
  const syncChannels = useCallback(
    (data: Settings) => {
      if (userId) writeAiChannels(userId, data)
    },
    [userId],
  )
  const fillIcons = useEffectEvent(async (items: Connection[], signal: AbortSignal) => {
    await Promise.all(
      items.map(async (item) => {
        if (item.icon || iconAttempts.current.has(item.id)) return
        iconAttempts.current.add(item.id)
        try {
          const result = await requestJson<{ icon: string | null }>(
            '/api/v1/ai/connections/' + item.id + '/icon',
            { method: 'POST', signal },
          )
          if (signal.aborted || !result.icon) return
          setSettings(
            (current) =>
              current && {
                ...current,
                connections: current.connections.map((row) =>
                  row.id === item.id && row.baseUrl === item.baseUrl
                    ? { ...row, icon: result.icon }
                    : row,
                ),
              },
          )
        } catch {
          // 图标只是补充信息：失败不打扰用户，本次会话内不再重复尝试
        }
      }),
    )
  })
  const busy = pendingAction !== undefined
  useErrorNotification('ai-settings', error)

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void requestJson<Settings>('/api/v1/ai/settings', { signal: abort.signal })
      .then((data) => {
        if (!abort.signal.aborted) {
          setSettings(data)
          syncChannels(data)
          if (data.plan) syncAiPlanCache(data.plan)
          void fillIcons(data.connections, abort.signal)
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => {
      abort.abort()
      endOperation()
    }
  }, [syncChannels])

  useEffect(() => {
    return subscribeAiPlan((nextPlan) => {
      if (nextPlan) {
        setSettings((current) => (current ? { ...current, plan: nextPlan } : current))
        return
      }
      const abort = controller.current
      if (!pending.current && abort && !abort.signal.aborted) {
        void refreshSettings(abort.signal).catch(() => {})
      }
    })
  }, [])

  useEffect(() => {
    if (!deleting) return
    document.getElementById('ai-confirm-' + deleting)?.focus()
  }, [deleting])

  async function reload(signal: AbortSignal) {
    const data = await requestJson<Settings>('/api/v1/ai/settings', { signal })
    if (!signal.aborted) {
      setSettings(data)
      syncChannels(data)
      if (data.plan) syncAiPlanCache(data.plan)
    }
  }

  async function run(action: Action, work: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setPendingAction(action)
    onBusyChange(true)
    setError(undefined)
    const abort = controller.current
    if (!abort || abort.signal.aborted) {
      pending.current = false
      setPendingAction(undefined)
      onBusyChange(false)
      return
    }
    try {
      await work(abort.signal)
    } catch (failure) {
      if (!abort.signal.aborted) setError(describeError(failure))
    } finally {
      pending.current = false
      if (!abort.signal.aborted) {
        setPendingAction(undefined)
        onBusyChange(false)
      }
    }
  }

  function choose(selection: Selection) {
    const key = selection.source === 'BUILTIN' ? 'BUILTIN' : (selection.connectionId ?? undefined)
    void run('select', async (signal) => {
      setSelecting(key)
      try {
        await requestJson('/api/v1/ai/selection', {
          method: 'PUT',
          body: JSON.stringify(selection),
          signal,
        })
        // 保存成功后只交接来源，不重新读取整页设置，避免回到顶部和额度区重建。
        if (!signal.aborted) {
          setSettings((current) => (current ? { ...current, selection } : current))
          if (userId) updateAiChannelSelection(userId, selection)
          announceAiPlanRefresh()
        }
      } finally {
        if (!signal.aborted) setSelecting(undefined)
      }
    })
  }

  function remove(id: string) {
    void run('delete', async (signal) => {
      await requestJson('/api/v1/ai/connections/' + id, { method: 'DELETE', signal })
      setDeleting(undefined)
      await reload(signal)
      announceAiPlanRefresh()
      requestAnimationFrame(() => {
        const activeNode = document.activeElement
        if (activeNode && activeNode !== document.body && activeNode.isConnected) return
        document.getElementById('ai-add')?.focus()
      })
    })
  }

  // 确认删除时把焦点送进确认操作，取消后回到该行的删除入口
  function cancelDelete(id: string) {
    setDeleting(undefined)
    requestAnimationFrame(() => document.getElementById('ai-delete-' + id)?.focus())
  }

  function claimDaily() {
    void run('claim', async (signal) => {
      const result = await claimDailyBonus(signal)
      if (!signal.aborted) {
        setSettings((current) => (current ? { ...current, plan: result.plan } : current))
        announceAiPlanRefresh(result.plan)
        if (result.grantedPoints > 0) {
          toast.show({
            id: 'daily-checkin-success',
            tone: 'success',
            title: t(($) => $.plan.claimedDailyToast, {
              points: formatNumber(result.grantedPoints, getLocale()),
            }),
          })
        }
      }
    })
  }

  const active = settings?.selection
  const connection = settings?.connections.find((item) => item.id === active?.connectionId)

  const quotas = useOfficialQuotas(active?.source === 'BYOK' ? connection : undefined, 'personal')

  if (!settings)
    return error ? <p className={styles.unavailable}>{t(($) => $.unavailable)}</p> : <AiLoading />

  // During a rolling deploy an older backend may not return the plan yet; do not crash on it.
  if (!settings.plan) return <p className={styles.unavailable}>{t(($) => $.unavailable)}</p>

  const builtinName = settings.builtin.name || t(($) => $.builtin)
  const builtinActive = settings.plan.officialEnabled && active?.source === 'BUILTIN'

  return (
    <section className={styles.section} aria-labelledby="ai-title">
      <header className={styles.heading}>
        <div>
          <h2 id="ai-title">{t(($) => $.title)}</h2>
          <p>{t(($) => $.intro)}</p>
        </div>
        {settings.plan.byokEnabled && (
          <Button
            id="ai-add"
            disabled={busy}
            onClick={() => void navigate('/account/ai/connections/new')}
          >
            {t(($) => $.add)}
            <AddIcon />
          </Button>
        )}
      </header>

      <AiPlanCard
        plan={settings.plan}
        claiming={pendingAction === 'claim'}
        disableActions={busy}
        onClaimDaily={claimDaily}
      />
      <AiOutputSettings />
      <AiPermissionSettings />

      <section className={styles.group} aria-labelledby="ai-source-title">
        <h3 className={styles.legend} id="ai-source-title">
          {t(($) => $.source)}
        </h3>
        {/* 切换来源时保留来源区可聚焦，避免禁用整个 fieldset 触发的焦点与滚动复位。 */}
        <fieldset
          className={styles.groupBody}
          disabled={busy && pendingAction !== 'select'}
          aria-labelledby="ai-source-title"
        >
          {(settings.plan.officialEnabled || settings.connections.length > 0) && (
            <ServiceList selectionKey={builtinActive ? 'BUILTIN' : (active?.connectionId ?? '')}>
              {settings.plan.officialEnabled && (
                <ServiceListItem
                  mark={<ConnectionMark name={builtinName} baseUrl="" builtin />}
                  name={builtinName}
                  model={
                    settings.builtin.enabled ? settings.builtin.model : t(($) => $.notConfigured)
                  }
                  capabilityLabel={
                    settings.builtin.enabled && settings.builtin.visionSupported !== undefined
                      ? settings.builtin.visionSupported
                        ? t(($) => $.visionSupported)
                        : t(($) => $.textOnly)
                      : undefined
                  }
                  modelWarning={!settings.builtin.enabled}
                  active={builtinActive}
                  activeLabel={t(($) => $.selected)}
                  inline
                  actions={null}
                  selectionAction={
                    <Tooltip content={t(($) => $.useSource, { name: builtinName })}>
                      <ServiceIconButton
                        action="use"
                        busy={selecting === 'BUILTIN'}
                        disabled={!settings.builtin.enabled}
                        aria-label={t(($) => $.useSource, { name: builtinName })}
                        onClick={() => choose({ source: 'BUILTIN', connectionId: null })}
                      />
                    </Tooltip>
                  }
                />
              )}
              {settings.connections.map((item) => {
                const selected = active?.source === 'BYOK' && active.connectionId === item.id
                const confirmingDelete = deleting === item.id
                const displayName = connectionName(item, settings.presets, t)
                return (
                  <ServiceListItem
                    key={item.id}
                    mark={
                      <ConnectionMark name={displayName} baseUrl={item.baseUrl} icon={item.icon} />
                    }
                    name={displayName}
                    model={item.model}
                    capabilityLabel={
                      item.visionSupported !== undefined
                        ? item.visionSupported
                          ? t(($) => $.visionSupported)
                          : t(($) => $.textOnly)
                        : undefined
                    }
                    address={item.baseUrl}
                    active={selected}
                    activeLabel={t(($) => $.selected)}
                    activeControl={
                      <ConnectionQuotaPopover
                        active={selected && !confirmingDelete}
                        id={item.id}
                        name={displayName}
                        view={quotas.views[item.id]}
                        busy={quotas.loading[item.id] ?? false}
                        onRefresh={quotas.refresh}
                      />
                    }
                    confirming={confirmingDelete}
                    selectionAction={
                      <Tooltip content={t(($) => $.useSource, { name: displayName })}>
                        <ServiceIconButton
                          action="use"
                          busy={selecting === item.id}
                          aria-label={t(($) => $.useSource, { name: displayName })}
                          onClick={() => choose({ source: 'BYOK', connectionId: item.id })}
                        />
                      </Tooltip>
                    }
                    actions={
                      <>
                        <Tooltip content={t(($) => $.editSource, { name: displayName })}>
                          <EditIconButton
                            aria-label={t(($) => $.editSource, { name: displayName })}
                            onClick={() => void navigate('/account/ai/connections/' + item.id)}
                          />
                        </Tooltip>
                        <Tooltip content={t(($) => $.deleteSource, { name: displayName })}>
                          <ServiceIconButton
                            id={'ai-delete-' + item.id}
                            action="delete"
                            aria-label={t(($) => $.deleteSource, { name: displayName })}
                            onClick={() => setDeleting(item.id)}
                          />
                        </Tooltip>
                      </>
                    }
                    confirmation={
                      <>
                        <span className={styles.confirmText}>{t(($) => $.deleteConfirm)}</span>
                        <LoadingButton
                          id={'ai-confirm-' + item.id}
                          type="button"
                          variant="danger-soft"
                          size="sm"
                          motion="rise"
                          busy={pendingAction === 'delete' && confirmingDelete}
                          busyLabel={t(($) => $.deleting)}
                          disabled={busy}
                          onClick={() => remove(item.id)}
                        >
                          {t(($) => $.confirm)}
                        </LoadingButton>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          motion="rise"
                          disabled={busy}
                          onClick={() => cancelDelete(item.id)}
                        >
                          {t(($) => $.cancel)}
                        </Button>
                      </>
                    }
                  />
                )
              })}
            </ServiceList>
          )}
          {!settings.connections.length &&
            (settings.plan.byokEnabled ? (
              !settings.plan.officialEnabled ? (
                <div className={styles.emptyAction}>
                  <p className={styles.empty}>{t(($) => $.plan.directEmpty)}</p>
                  <Button
                    width="auto"
                    disabled={busy}
                    onClick={() => void navigate('/account/ai/connections/new')}
                  >
                    {t(($) => $.plan.addFirstConnection)}
                    <AddIcon />
                  </Button>
                </div>
              ) : (
                <p className={styles.empty}>{t(($) => $.empty)}</p>
              )
            ) : (
              <p className={styles.empty}>{t(($) => $.plan.plusOrDirectOnly)}</p>
            ))}
        </fieldset>
      </section>
    </section>
  )
}

export function AiLoading() {
  const { t } = useTranslation('ai')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.loading)}
      fallback={
        <div className={`${styles.section} ${styles.loading}`} aria-hidden="true">
          <div className={styles.loadingHeading}>
            <div className={styles.loadingHeadingCopy}>
              <Skeleton />
              <Skeleton />
            </div>
            <Skeleton shape="rectangle" />
          </div>
          <div className={styles.loadingPreference}>
            <Skeleton />
            <Skeleton shape="rectangle" />
          </div>
          <div className={styles.group}>
            <span className={styles.loadingLegend}>
              <Skeleton />
            </span>
            <div className={styles.list}>
              {[0, 1].map((index) => (
                <div className={styles.entry} key={index}>
                  <div className={styles.source}>
                    <Skeleton shape="circle" />
                    <div className={styles.details}>
                      <Skeleton />
                      <Skeleton />
                      <div className={styles.meta}>
                        <Skeleton />
                        <Skeleton />
                      </div>
                    </div>
                    <div className={styles.actions}>
                      <Skeleton shape="circle" />
                      <Skeleton shape="circle" />
                      <Skeleton shape="circle" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    />
  )
}
