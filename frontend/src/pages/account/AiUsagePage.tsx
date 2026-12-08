import { useEffect, useRef, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { BackLink } from '@/shared/ui/BackLink'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import { usePullRefresh } from '@/shared/lib/pageRefresh'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { ConnectionMark } from './ConnectionMark'
import { connectionName } from './presetNames'
import type { Connection, Settings } from './AiSettings'
import {
  type ConnectionUsage,
  createRequestGate,
  loadQuotaViews,
  loadUsageSummary,
  mergeQuotas,
  type QuotaStatus,
  type QuotaView,
  type QuotaWindow,
  type Source,
  startPolling,
  startVisibilityRefresh,
  type UsagePeriod,
  type UsageSummary,
} from './aiUsage'
import styles from './AiUsagePage.module.css'

type Tab = 'quota' | 'usage'

const periodOptions: { value: UsagePeriod; label: 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' }[] = [
  { value: 'TODAY', label: 'TODAY' },
  { value: 'LAST_7_DAYS', label: 'LAST_7_DAYS' },
  { value: 'LAST_30_DAYS', label: 'LAST_30_DAYS' },
]

function count(value: number | null, locale: ReturnType<typeof getLocale>) {
  return value === null ? '—' : formatNumber(value, locale)
}

function sourceLabel(source: Source, t: TFunction<'ai'>) {
  return source === 'BUILTIN' ? t(($) => $.builtin) : t(($) => $.byok)
}

function quotaWindowLabel(key: string, fallback: string | null, t: TFunction<'ai'>) {
  switch (key) {
    case '5h':
      return t(($) => $.usagePage.quota.window['5h'])
    case 'weekly':
      return t(($) => $.usagePage.quota.window.weekly)
    case 'monthly':
      return t(($) => $.usagePage.quota.window.monthly)
    case 'rolling':
      return t(($) => $.usagePage.quota.window.rolling)
    case 'mcp':
      return t(($) => $.usagePage.quota.window.mcp)
    default:
      return fallback ?? key
  }
}

function quotaStatusText(status: QuotaStatus, t: TFunction<'ai'>) {
  switch (status) {
    case 'NO_SUBSCRIPTION':
      return t(($) => $.usagePage.quota.noSubscription)
    case 'AUTH_FAILED':
      return t(($) => $.usagePage.quota.authFailed)
    case 'UNSUPPORTED':
      return t(($) => $.usagePage.quota.unsupported)
    case 'UNAVAILABLE':
      return t(($) => $.usagePage.quota.unavailable)
    case 'CONSOLE_AUTH_REQUIRED':
      return t(($) => $.usagePage.quota.consoleAuth)
    default:
      return ''
  }
}

function WindowReading({
  window,
  t,
  locale,
}: {
  window: QuotaWindow
  t: TFunction<'ai'>
  locale: ReturnType<typeof getLocale>
}) {
  const low = window.remainingPercent !== null && window.remainingPercent <= 20
  return (
    <li className={styles.window} data-low={low || undefined}>
      <div className={styles.windowHead}>
        <span className={styles.windowLabel}>{quotaWindowLabel(window.key, window.label, t)}</span>
        {window.model && <span className={styles.modelName}>{window.model}</span>}
        {window.limited && (
          <span className={styles.badge}>{t(($) => $.usagePage.quota.limited)}</span>
        )}
        {low && (
          <span className={styles.badge} data-tone="warning">
            {t(($) => $.usagePage.quota.low)}
          </span>
        )}
      </div>
      {window.unlimited ? (
        <p className={styles.unlimited}>{t(($) => $.usagePage.quota.unlimited)}</p>
      ) : (
        <>
          <p className={styles.reading}>
            <span className={styles.figure}>
              {window.remainingPercent === null
                ? t(($) => $.usagePage.quota.unknown)
                : formatNumber(window.remainingPercent, locale, { maximumFractionDigits: 1 })}
            </span>
            {window.remainingPercent !== null && <span className={styles.unit}>%</span>}
          </p>
          {window.remainingPercent !== null && (
            <div className={styles.meterTrack}>
              <progress
                className={styles.meter}
                max={100}
                value={window.remainingPercent}
                aria-hidden="true"
              />
            </div>
          )}
        </>
      )}
      {window.resetsAt && (
        <p className={styles.reset}>
          {t(($) => $.usagePage.quota.resets, { time: date(window.resetsAt) })}
        </p>
      )}
    </li>
  )
}

function QuotaBody({
  view,
  t,
  locale,
}: {
  view: QuotaView
  t: TFunction<'ai'>
  locale: ReturnType<typeof getLocale>
}) {
  return (
    <div className={styles.quotaBody}>
      {view.status !== 'OK' && (
        <p
          className={styles.status}
          data-tone={view.status === 'AUTH_FAILED' ? 'warning' : undefined}
        >
          {quotaStatusText(view.status, t)}
        </p>
      )}
      {view.stale && (
        <p className={styles.stale}>
          {t(($) => $.usagePage.quota.stale)} ·{' '}
          {t(($) => $.usagePage.quota.updated, { time: date(view.checkedAt) })}
        </p>
      )}
      {!!view.windows.length && (
        <ul className={styles.windows}>
          {view.windows.map((window) => (
            <WindowReading
              key={window.key + ':' + (window.model ?? '')}
              window={window}
              t={t}
              locale={locale}
            />
          ))}
        </ul>
      )}
      {view.balances?.map((balance) => (
        <p className={styles.reading} key={balance.currency}>
          <strong>{balance.remaining}</strong>
          <span className={styles.unit}>{balance.currency}</span>
        </p>
      ))}
      {view.status === 'OK' && !view.stale && (
        <p className={styles.meta}>
          {t(($) => $.usagePage.quota.updated, { time: date(view.checkedAt) })}
        </p>
      )}
      {view.status === 'CONSOLE_AUTH_REQUIRED' && view.consoleUrl && (
        <a className={styles.consoleLink} href={view.consoleUrl} target="_blank" rel="noreferrer">
          {t(($) => $.usagePage.quota.consoleEntry)}
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M5 11 11 5M6.5 5H11v4.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      )}
      {view.provider === 'kimi' && (
        <p className={styles.note}>{t(($) => $.usagePage.quota.providerNote.kimi)}</p>
      )}
    </div>
  )
}

function usageName(row: ConnectionUsage, settings: Settings | undefined, t: TFunction<'ai'>) {
  if (row.key === 'builtin') return row.name || t(($) => $.usagePage.usage.builtin)
  if (row.key === 'unsaved') return t(($) => $.usagePage.usage.unsaved)
  const connection = settings?.connections.find((item) => item.id === row.connectionId)
  return connection ? connectionName(connection, settings?.presets ?? [], t) : row.name
}

function usageMark(row: ConnectionUsage, settings: Settings | undefined) {
  if (row.key === 'builtin') return { name: '', baseUrl: '', icon: null, builtin: true }
  const connection = settings?.connections.find((item) => item.id === row.connectionId)
  return {
    name: row.name,
    baseUrl: connection?.baseUrl ?? '',
    icon: connection?.icon ?? null,
    builtin: false,
  }
}

export function AiUsagePage() {
  const { t } = useTranslation('ai')
  const locale = getLocale()
  const quotaReveal = useReveal<HTMLElement>()
  const usageReveal = useReveal<HTMLElement>()
  const [settings, setSettings] = useState<Settings>()
  const [settingsError, setSettingsError] = useState<ErrorDescription>()
  const [tab, setTab] = useState<Tab>('quota')
  const [quotas, setQuotas] = useState<Record<string, QuotaView>>({})
  const [quotaBusy, setQuotaBusy] = useState(false)
  const [period, setPeriod] = useState<UsagePeriod>('TODAY')
  const [summary, setSummary] = useState<UsageSummary>()
  const [usageBusy, setUsageBusy] = useState(false)
  const [usageError, setUsageError] = useState<ErrorDescription>()
  const quotaController = useRef<AbortController | null>(null)
  const pullController = useRef<AbortController | null>(null)
  const quotaGate = useRef(createRequestGate())
  const summaryGate = useRef(createRequestGate())
  useErrorNotification('ai-usage-settings', settingsError)
  useErrorNotification('ai-usage-summary', usageError)

  useEffect(() => () => pullController.current?.abort(), [])

  usePullRefresh(async () => {
    pullController.current?.abort()
    const abort = new AbortController()
    pullController.current = abort
    try {
      const nextSettings = await requestJson<Settings>('/api/v1/ai/settings', {
        signal: abort.signal,
      })
      if (abort.signal.aborted) return
      setSettings(nextSettings)
      setSettingsError(undefined)
      if (tab === 'quota') {
        const token = quotaGate.current.begin()
        const results = await loadQuotaViews(nextSettings, true, abort.signal)
        if (!abort.signal.aborted && quotaGate.current.accept(token)) {
          setQuotas((current) => mergeQuotas(current, results))
        }
      } else {
        const token = summaryGate.current.begin()
        const value = await loadUsageSummary(period, abort.signal)
        if (!abort.signal.aborted && summaryGate.current.accept(token)) {
          setSummary(value)
          setUsageError(undefined)
        }
      }
    } catch (failure: unknown) {
      if (!abort.signal.aborted) {
        if (tab === 'usage') setUsageError(describeError(failure))
        else setSettingsError(describeError(failure))
      }
    } finally {
      if (pullController.current === abort) pullController.current = null
    }
  })

  useEffect(() => {
    const abort = new AbortController()
    void requestJson<Settings>('/api/v1/ai/settings', { signal: abort.signal })
      .then((value) => {
        if (!abort.signal.aborted) setSettings(value)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setSettingsError(describeError(failure))
      })
    return () => abort.abort()
  }, [])

  useEffect(() => {
    if (tab !== 'quota' || !settings) return
    const abort = new AbortController()
    quotaController.current = abort
    const load = () => {
      const token = quotaGate.current.begin()
      void loadQuotaViews(settings, false, abort.signal).then((results) => {
        if (abort.signal.aborted || !quotaGate.current.accept(token)) return
        setQuotas((current) => mergeQuotas(current, results))
      })
    }
    const stop = startPolling(load, document)
    return () => {
      abort.abort()
      stop()
      if (quotaController.current === abort) quotaController.current = null
    }
  }, [tab, settings])

  useEffect(() => {
    if (tab !== 'usage') return
    const abort = new AbortController()
    const load = () => {
      const token = summaryGate.current.begin()
      setUsageBusy(true)
      setUsageError(undefined)
      void loadUsageSummary(period, abort.signal)
        .then((value) => {
          if (abort.signal.aborted || !summaryGate.current.accept(token)) return
          setSummary(value)
        })
        .catch((failure: unknown) => {
          if (abort.signal.aborted || !summaryGate.current.accept(token)) return
          setUsageError(describeError(failure))
        })
        .finally(() => {
          if (!abort.signal.aborted && summaryGate.current.accept(token)) setUsageBusy(false)
        })
    }
    const stop = startVisibilityRefresh(load, document)
    return () => {
      abort.abort()
      stop()
    }
  }, [tab, period])

  function refreshQuotas() {
    const abort = quotaController.current
    if (!abort || abort.signal.aborted || !settings) return
    setQuotaBusy(true)
    const token = quotaGate.current.begin()
    void loadQuotaViews(settings, true, abort.signal)
      .then((results) => {
        if (abort.signal.aborted || !quotaGate.current.accept(token)) return
        setQuotas((current) => mergeQuotas(current, results))
      })
      .finally(() => {
        if (!abort.signal.aborted) setQuotaBusy(false)
      })
  }

  const currentId = settings?.selection.source === 'BYOK' ? settings.selection.connectionId : null
  const connections = settings?.connections ?? []
  const orderedConnections: Connection[] = currentId
    ? [
        ...connections.filter((item) => item.id === currentId),
        ...connections.filter((item) => item.id !== currentId),
      ]
    : connections
  const visibleSummary = summary?.period === period ? summary : undefined

  return (
    <Shell wide>
      <PageHeader
        back={<BackLink to="/account#ai" label={t(($) => $.usagePage.back)} />}
        title={t(($) => $.usagePage.title)}
        description={t(($) => $.usagePage.intro)}
        actions={
          tab === 'quota' ? (
            <LoadingButton
              type="button"
              className={styles.refresh}
              busy={quotaBusy}
              busyLabel={t(($) => $.usagePage.quota.refreshing)}
              onClick={refreshQuotas}
            >
              {t(($) => $.usagePage.quota.refresh)}
            </LoadingButton>
          ) : undefined
        }
      />
      <div className={styles.page}>
        <SegmentedControl
          label={t(($) => $.usagePage.title)}
          value={tab}
          options={[
            { value: 'quota', label: t(($) => $.usagePage.tabs.quota) },
            { value: 'usage', label: t(($) => $.usagePage.tabs.usage) },
          ]}
          onChange={(value) => setTab(value as Tab)}
        />
        {!settings && !settingsError && (
          <LoadingState label={t(($) => $.usagePage.loading)} layout="block" />
        )}
        {!settings && settingsError && (
          <p className={styles.empty}>{t(($) => $.usagePage.unavailable)}</p>
        )}
        {settings && tab === 'quota' && (
          <section ref={quotaReveal} className={styles.panel} aria-labelledby="ai-quota-title">
            <div className={styles.panelHead}>
              <div>
                <h2 id="ai-quota-title">{t(($) => $.usagePage.tabs.quota)}</h2>
                <p>{t(($) => $.usagePage.quota.note)}</p>
              </div>
            </div>
            {!orderedConnections.length ? (
              <p className={styles.empty}>{t(($) => $.usagePage.quota.empty)}</p>
            ) : (
              <ul className={styles.quotaList}>
                {orderedConnections.map((item) => {
                  const quota = quotas[item.id]
                  const selected = item.id === currentId
                  const displayName = connectionName(item, settings.presets, t)
                  return (
                    <li
                      key={item.id}
                      className={styles.quotaCard}
                      data-current={selected || undefined}
                    >
                      <header className={styles.quotaHead}>
                        <ConnectionMark
                          name={displayName}
                          baseUrl={item.baseUrl}
                          icon={item.icon}
                        />
                        <div className={styles.quotaIdentity}>
                          <strong>{displayName}</strong>
                          <span className={styles.tag}>{item.model}</span>
                        </div>
                        {selected && (
                          <span className={styles.currentTag}>{t(($) => $.current)}</span>
                        )}
                      </header>
                      {quota ? (
                        <QuotaBody view={quota} t={t} locale={locale} />
                      ) : (
                        <p className={styles.loadingText}>{t(($) => $.usagePage.quota.loading)}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
        {settings && tab === 'usage' && (
          <section ref={usageReveal} className={styles.panel} aria-labelledby="ai-usage-title">
            <div className={styles.panelHead}>
              <div>
                <h2 id="ai-usage-title">{t(($) => $.usagePage.tabs.usage)}</h2>
                <p>{t(($) => $.usagePage.usage.note)}</p>
              </div>
            </div>
            <SegmentedControl
              label={t(($) => $.usagePage.tabs.usage)}
              value={period}
              options={periodOptions.map((option) => ({
                value: option.value,
                label: t(($) => $.usagePage.usage.periods[option.label]),
              }))}
              onChange={(value) => setPeriod(value as UsagePeriod)}
              variant="option"
            />
            {!visibleSummary && usageBusy && (
              <LoadingState label={t(($) => $.usagePage.loading)} layout="block" />
            )}
            {visibleSummary && (
              <>
                <div className={styles.sources}>
                  {visibleSummary.sources.map((item) => {
                    const current = settings.selection.source === item.source
                    return (
                      <div
                        key={item.source}
                        className={styles.source}
                        data-current={current || undefined}
                      >
                        <div className={styles.sourceHead}>
                          <strong>{sourceLabel(item.source, t)}</strong>
                          {current && (
                            <span className={styles.currentTag}>{t(($) => $.current)}</span>
                          )}
                          {item.limit === null && (
                            <span className={styles.badge}>
                              {t(($) => $.usagePage.usage.unlimited)}
                            </span>
                          )}
                        </div>
                        <p className={styles.reading}>
                          <span className={styles.figure}>
                            {formatNumber(item.attempts, locale)}
                          </span>
                          {item.limit !== null && visibleSummary.period === 'TODAY' && (
                            <span className={styles.limit}>
                              / {formatNumber(item.limit, locale)}
                            </span>
                          )}
                        </p>
                        <dl className={styles.facts}>
                          <div>
                            <dt>{t(($) => $.usagePage.usage.outcomes)}</dt>
                            <dd>
                              {formatNumber(item.successes, locale)} /{' '}
                              {formatNumber(item.failures, locale)}
                            </dd>
                          </div>
                          <div>
                            <dt>{t(($) => $.usagePage.usage.tokens)}</dt>
                            <dd>
                              {count(item.inputTokens, locale)} / {count(item.outputTokens, locale)}
                            </dd>
                          </div>
                          {item.limit !== null && (
                            <div>
                              <dt>{t(($) => $.usagePage.usage.limit)}</dt>
                              <dd>{formatNumber(item.limit, locale)}</dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    )
                  })}
                </div>
                {visibleSummary.detailFrom === null ? (
                  <p className={styles.note}>{t(($) => $.usagePage.usage.detailMissing)}</p>
                ) : visibleSummary.detailFrom > visibleSummary.from ? (
                  <p className={styles.note}>
                    {t(($) => $.usagePage.usage.detailFrom, {
                      date: formatDate(visibleSummary.detailFrom + 'T00:00:00', locale, {
                        dateStyle: 'medium',
                      }),
                    })}
                  </p>
                ) : null}
                {visibleSummary.tokensIncomplete && (
                  <p className={styles.note}>{t(($) => $.usagePage.usage.tokensIncomplete)}</p>
                )}
                {!visibleSummary.connections.length ? (
                  <p className={styles.empty}>{t(($) => $.usagePage.usage.empty)}</p>
                ) : (
                  <ul className={styles.connections}>
                    {visibleSummary.connections.map((row) => {
                      const name = usageName(row, settings, t)
                      const mark = usageMark(row, settings)
                      return (
                        <li
                          key={row.key}
                          className={styles.connection}
                          data-current={row.current || undefined}
                          data-deleted={row.deleted || undefined}
                        >
                          <div className={styles.connectionHead}>
                            <ConnectionMark
                              name={mark.name || name}
                              baseUrl={mark.baseUrl}
                              icon={mark.icon}
                              builtin={mark.builtin}
                            />
                            <div className={styles.connectionIdentity}>
                              <strong>{name}</strong>
                              <span className={styles.tag}>{sourceLabel(row.source, t)}</span>
                              {row.current && (
                                <span className={styles.currentTag}>
                                  {t(($) => $.usagePage.usage.current)}
                                </span>
                              )}
                              {row.deleted && (
                                <span className={styles.badge} data-tone="warning">
                                  {t(($) => $.usagePage.usage.deleted)}
                                </span>
                              )}
                            </div>
                            <dl className={styles.connectionFacts}>
                              <div>
                                <dt>{t(($) => $.usagePage.usage.attempts)}</dt>
                                <dd>{formatNumber(row.attempts, locale)}</dd>
                              </div>
                              <div>
                                <dt>{t(($) => $.usagePage.usage.outcomes)}</dt>
                                <dd>
                                  {formatNumber(row.successes, locale)} /{' '}
                                  {formatNumber(row.failures, locale)}
                                </dd>
                              </div>
                              <div>
                                <dt>{t(($) => $.usagePage.usage.tokens)}</dt>
                                <dd>
                                  {count(row.inputTokens, locale)} /{' '}
                                  {count(row.outputTokens, locale)}
                                </dd>
                              </div>
                            </dl>
                          </div>
                          {!!row.models.length && (
                            <details className={styles.models}>
                              <summary>{t(($) => $.usagePage.usage.models)}</summary>
                              <ul>
                                {row.models.map((model) => (
                                  <li key={model.model}>
                                    <span className={styles.modelLabel}>
                                      {model.model === '*'
                                        ? t(($) => $.usagePage.usage.modelQuery)
                                        : model.model}
                                    </span>
                                    <span>{formatNumber(model.attempts, locale)}</span>
                                    <span>
                                      {formatNumber(model.successes, locale)} /{' '}
                                      {formatNumber(model.failures, locale)}
                                    </span>
                                    <span>
                                      {count(model.inputTokens, locale)} /{' '}
                                      {count(model.outputTokens, locale)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </Shell>
  )
}
