import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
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
import { type AgentTrust, AgentTrustSelect } from '@/shared/jio/AgentTrustSelect'
import { updateAiChannelSelection, writeAiChannels } from '@/shared/jio/aiChannels'
import { acceptAgentPreferences, type AgentPreferences } from '@/shared/jio/outputPreferences'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { ConnectionMark } from './ConnectionMark'
import { OfficialChannelQuota } from './OfficialChannelQuota'
import { useOfficialQuotas } from './useOfficialQuotas'
import { AiOutputSettings } from './AiOutputSettings'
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
export type Plan = {
  tier: 'FREE' | 'MEMBER' | 'PREMIUM'
  aiEnabled: boolean
  byokEnabled: boolean
  admin: boolean
  monthlyPoints: number | null
  usedPoints: number
  periodStart: string | null
  periodEnd: string | null
  fastAiEnabled: boolean
  freeDailyFastLimit: number
  freeDailyFastUsed: number
  freeDailyResetsAt: string | null
  fastFixedPoints: number
}
export type Settings = {
  selection: Selection
  builtin: { enabled: boolean; name: string; model: string }
  connections: Connection[]
  presets: Preset[]
  plan: Plan
}
type Action = 'select' | 'delete' | 'trust'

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

const STADIUM_STRAIGHT = 116
const STADIUM_HALF = 58
const STADIUM_RADIUS = 64
const STADIUM_ARC = Math.PI * STADIUM_RADIUS
const STADIUM_PERIMETER = 2 * STADIUM_STRAIGHT + 2 * STADIUM_ARC
const STADIUM_TRACK_PATH = 'M 140 18 L 198 18 A 64 64 0 0 1 198 146 L 82 146 A 64 64 0 0 1 82 18 Z'
const STADIUM_INNER_PATH = 'M 140 30 L 198 30 A 52 52 0 0 1 198 134 L 82 134 A 52 52 0 0 1 82 30 Z'

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}

function getStadiumPoint(percent: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, percent))
  let dist = (clamped / 100) * STADIUM_PERIMETER

  if (dist <= STADIUM_HALF) {
    return { x: roundCoord(140 + dist), y: 18 }
  }
  dist -= STADIUM_HALF

  if (dist <= STADIUM_ARC) {
    const theta = -Math.PI / 2 + dist / STADIUM_RADIUS
    return {
      x: roundCoord(198 + STADIUM_RADIUS * Math.cos(theta)),
      y: roundCoord(82 + STADIUM_RADIUS * Math.sin(theta)),
    }
  }
  dist -= STADIUM_ARC

  if (dist <= STADIUM_STRAIGHT) {
    return { x: roundCoord(198 - dist), y: 146 }
  }
  dist -= STADIUM_STRAIGHT

  if (dist <= STADIUM_ARC) {
    const theta = Math.PI / 2 + dist / STADIUM_RADIUS
    return {
      x: roundCoord(82 + STADIUM_RADIUS * Math.cos(theta)),
      y: roundCoord(82 + STADIUM_RADIUS * Math.sin(theta)),
    }
  }
  dist -= STADIUM_ARC

  return { x: roundCoord(82 + dist), y: 18 }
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
        <svg className={styles.stadiumSvg} viewBox="0 0 280 164" role="img" aria-label={ariaLabel}>
          <path className={styles.stadiumInner} d={STADIUM_INNER_PATH} aria-hidden="true" />
          <g className={styles.stadiumGates} aria-hidden="true">
            <line className={styles.stadiumGateStart} x1={138} y1={5} x2={138} y2={11} />
            <line className={styles.stadiumGateStart} x1={142} y1={5} x2={142} y2={11} />
            <line className={styles.stadiumGateTick} x1={268} y1={82} x2={275} y2={82} />
            <line className={styles.stadiumGateTick} x1={140} y1={153} x2={140} y2={159} />
            <line className={styles.stadiumGateTick} x1={5} y1={82} x2={12} y2={82} />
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
              r={5}
              aria-hidden="true"
            />
          )}
        </svg>
        <div className={styles.stadiumInfield}>
          <span className={styles.quotaLabel}>{label}</span>
          <strong className={styles.quotaFigure} data-tone={tone}>
            {unlimited ? '∞' : formatNumber(animatedRemaining, locale)}
          </strong>
          <div className={styles.quotaMeta}>
            {unlimited ? (
              <span className={styles.quotaBadge} data-tone="unlimited">
                {t(($) => $.plan.unlimitedQuota)}
              </span>
            ) : (
              <>
                <span className={styles.quotaTotal}>/ {formatNumber(total, locale)}</span>
                <span className={styles.quotaBadge} data-tone={tone}>
                  {remaining <= 0
                    ? t(($) => $.plan.depleted)
                    : t(($) => $.plan.remainingPercent, { percent: roundedPercent })}
                </span>
              </>
            )}
          </div>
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

function AiPlanCard({ plan }: { plan: Plan }) {
  const { t } = useTranslation('ai')
  const { t: commonText } = useTranslation('common')
  const freeRemaining = Math.max(0, plan.freeDailyFastLimit - plan.freeDailyFastUsed)
  const hasQuotaChart = plan.aiEnabled || (plan.fastAiEnabled && plan.freeDailyFastLimit > 0)
  const monthlyRemaining =
    plan.monthlyPoints === null ? null : Math.max(0, plan.monthlyPoints - plan.usedPoints)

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
          <div className={styles.planIdentity}>
            <span className={styles.planCrest} data-tier={plan.tier} aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none">
                <path
                  d="M10 2.5 12.1 7.9 17.5 10l-5.4 2.1L10 17.5l-2.1-5.4L2.5 10l5.4-2.1L10 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <p className={styles.planTier}>{tierName(plan.tier)}</p>
          </div>
          <p className={styles.planNote}>
            {plan.admin
              ? t(($) => $.plan.adminNote)
              : plan.aiEnabled
                ? t(($) => $.plan.aiNote)
                : t(($) => $.plan.freeNote, { limit: plan.freeDailyFastLimit })}
          </p>
        </div>

        {plan.aiEnabled ? (
          <dl className={styles.planFacts}>
            {!plan.admin && (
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
                  {t(($) => $.plan.fastBilling)}
                </dt>
                <dd>{t(($) => $.plan.fastBillingValue, { points: plan.fastFixedPoints })}</dd>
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
                {plan.byokEnabled ? t(($) => $.plan.available) : t(($) => $.plan.plusOnly)}
              </dd>
            </div>
          </dl>
        ) : (
          <div className={styles.planFooter}>
            {plan.fastAiEnabled && plan.freeDailyFastLimit > 0 && plan.freeDailyResetsAt && (
              <dl className={styles.planFacts}>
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
                  <dd>{date(plan.freeDailyResetsAt)}</dd>
                </div>
              </dl>
            )}
            <div className={styles.planAction}>
              <ButtonLink width="auto" to="/membership">
                {t(($) => $.plan.upgrade)}
              </ButtonLink>
            </div>
          </div>
        )}
      </div>

      {hasQuotaChart &&
        (plan.aiEnabled ? (
          <PlanQuotaChart
            label={
              plan.monthlyPoints === null
                ? t(($) => $.plan.points)
                : t(($) => $.plan.remainingLabel)
            }
            remaining={monthlyRemaining}
            used={plan.usedPoints}
            total={plan.monthlyPoints}
            usedLabel={t(($) => $.plan.usedLabel)}
            totalLabel={t(($) => $.plan.totalLabel)}
          />
        ) : (
          <PlanQuotaChart
            label={t(($) => $.plan.freeRemainingLabel)}
            remaining={freeRemaining}
            used={plan.freeDailyFastUsed}
            total={plan.freeDailyFastLimit}
            usedLabel={t(($) => $.plan.freeUsedLabel)}
            totalLabel={t(($) => $.plan.freeLimitLabel)}
          />
        ))}
    </section>
  )
}

export function AiSettings({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation('ai')
  const { t: jioText } = useTranslation('jio')
  const { user } = useCurrentUser()
  const userId = user?.id ?? ''
  const navigate = useNavigate()
  const [agentPreference, setAgentPreference] = useState<{
    trustLevel: AgentTrust
    version: number
  }>()
  const [settings, setSettings] = useState<Settings>()
  const [error, setError] = useState<ErrorDescription>()
  const [pendingAction, setPendingAction] = useState<Action>()
  const [selecting, setSelecting] = useState<string>()
  const [deleting, setDeleting] = useState<string>()
  const pending = useRef(false)
  const iconAttempts = useRef(new Set<string>())
  const controller = useRef<AbortController | null>(null)
  const endOperation = useEffectEvent(() => onBusyChange(false))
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
    void Promise.all([
      requestJson<Settings>('/api/v1/ai/settings', { signal: abort.signal }),
      requestJson<{ trustLevel: AgentTrust; version: number }>('/api/v1/ai/agent-preferences', {
        signal: abort.signal,
      }),
    ])
      .then(([data, preference]) => {
        if (!abort.signal.aborted) {
          setSettings(data)
          syncChannels(data)
          setAgentPreference(preference)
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
    if (!deleting) return
    document.getElementById('ai-confirm-' + deleting)?.focus()
  }, [deleting])

  async function reload(signal: AbortSignal) {
    const data = await requestJson<Settings>('/api/v1/ai/settings', { signal })
    if (!signal.aborted) {
      setSettings(data)
      syncChannels(data)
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

  function changeTrust(trustLevel: AgentTrust) {
    if (!agentPreference) return
    void run('trust', async (signal) => {
      const updated = await requestJson<AgentPreferences>('/api/v1/ai/agent-preferences', {
        method: 'PUT',
        body: JSON.stringify({
          operationId: crypto.randomUUID(),
          version: agentPreference.version,
          trustLevel,
        }),
        signal,
      })
      if (!signal.aborted) {
        setAgentPreference(updated)
        acceptAgentPreferences(updated)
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

  if (!settings.plan.aiEnabled) {
    return (
      <section className={styles.section} aria-labelledby="ai-title">
        <header className={styles.heading}>
          <div>
            <h2 id="ai-title">{t(($) => $.title)}</h2>
            <p>{t(($) => $.intro)}</p>
          </div>
        </header>
        <AiPlanCard plan={settings.plan} />
      </section>
    )
  }

  const builtinName = settings.builtin.name || t(($) => $.builtin)
  const builtinActive = active?.source === 'BUILTIN'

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

      <AiPlanCard plan={settings.plan} />
      <AiOutputSettings />
      {agentPreference && (
        <div className={styles.preference}>
          <AgentTrustSelect
            account
            value={agentPreference.trustLevel}
            disabled={busy}
            onChange={changeTrust}
          />
          <p>{jioText(($) => $.trustHelp)}</p>
        </div>
      )}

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
          <ServiceList selectionKey={builtinActive ? 'BUILTIN' : (active?.connectionId ?? '')}>
            <ServiceListItem
              mark={<ConnectionMark name={builtinName} baseUrl="" builtin />}
              name={builtinName}
              model={settings.builtin.enabled ? settings.builtin.model : t(($) => $.notConfigured)}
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
                  address={item.baseUrl}
                  active={selected}
                  activeLabel={t(($) => $.selected)}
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
          {!settings.connections.length && (
            <p className={styles.empty}>
              {settings.plan.byokEnabled ? t(($) => $.empty) : t(($) => $.plan.plusOnly)}
            </p>
          )}
        </fieldset>
      </section>

      {active?.source === 'BYOK' && connection && (
        <OfficialChannelQuota
          id={connection.id}
          name={connectionName(connection, settings.presets, t)}
          view={quotas.views[connection.id]}
          busy={quotas.loading[connection.id] ?? false}
          onRefresh={quotas.refresh}
        />
      )}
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
