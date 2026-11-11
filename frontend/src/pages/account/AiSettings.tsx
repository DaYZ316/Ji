import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { AgentTrustSelect, type AgentTrust } from '@/shared/jio/AgentTrustSelect'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { ConnectionMark } from './ConnectionMark'
import { centerSubmitOrigin, setSubmitOrigin } from './submitMotion'
import welcomeStyles from './OAuth.module.css'
import styles from './AiSettings.module.css'

type Source = 'BUILTIN' | 'BYOK'
type Selection = { source: Source; connectionId: string | null }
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
}
export type Settings = {
  selection: Selection
  builtin: { enabled: boolean; name: string; model: string }
  connections: Connection[]
  presets: { id: string; name: string; baseUrl: string }[]
}
type Usage = {
  source: Source
  attempts: number
  successes: number
  failures: number
  limit: number | null
  globalLimit: number | null
  globalAttempts: number | null
  inputTokens: number | null
  outputTokens: number | null
  resetsAt: string
}
type Check = { model: string; durationMs: number; checkedAt: string }
type Action = 'select' | 'fetch' | 'check' | 'delete' | 'trust'
const closeDuration = 500 // 与详情区收放使用的 --motion-resize 保持一致

export function SubmitContent({ label }: { label: string }) {
  return (
    <span className={welcomeStyles.submitContent}>
      <span className={welcomeStyles.submitText}>{label}</span>
      {[0, 1].map((index) => (
        <svg
          key={index}
          className={index === 0 ? welcomeStyles.submitArrow : welcomeStyles.submitArrowIncoming}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 12h14m-6-6 6 6-6 6"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  )
}

function LatencyReading({
  value,
  locale,
}: {
  value: number
  locale: ReturnType<typeof getLocale>
}) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let start: number | undefined
    function tick(now: number) {
      start ??= now
      const progress = Math.min(1, (now - start) / 640)
      setDisplay(Math.round(value * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span className={styles.figure}>{formatNumber(reduced ? value : display, locale)}</span>
}

// 单行文字超出时省略，并只在真的被截断时用 Tooltip 展示完整内容
function OverflowText({ text, className }: { text: string; className: string }) {
  const node = useRef<HTMLSpanElement>(null)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    const element = node.current
    if (!element) return
    const update = () => setTruncated(element.scrollWidth > element.clientWidth + 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, truncated])
  const content = (
    <span ref={node} className={className}>
      {text}
    </span>
  )
  return truncated ? <Tooltip content={text}>{content}</Tooltip> : content
}

function SourceChoice({
  name,
  selected,
  busy,
  enabled = true,
  onChoose,
}: {
  name: string
  selected: boolean
  busy: boolean
  enabled?: boolean
  onChoose: () => void
}) {
  const { t } = useTranslation('ai')
  return (
    <div className={styles.choiceStage} data-selected={selected || undefined}>
      <LoadingButton
        type="button"
        className={styles.useAction}
        busy={busy}
        busyLabel={t(($) => $.selecting)}
        disabled={!enabled || selected}
        aria-label={t(($) => $.useSource, { name })}
        aria-hidden={selected || undefined}
        inert={selected || undefined}
        onClick={onChoose}
      >
        <span className={styles.actionContent}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
          {t(($) => $.use)}
        </span>
      </LoadingButton>
      <span
        id={selected ? 'ai-selected' : undefined}
        className={styles.currentTag}
        aria-hidden={!selected || undefined}
        tabIndex={-1}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m5 12 4 4L19 6" />
        </svg>
        {t(($) => $.selected)}
      </span>
    </div>
  )
}

export function AiSettings({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation('ai')
  const { t: jioText } = useTranslation('jio')
  const navigate = useNavigate()
  const locale = getLocale()
  const [agentPreference, setAgentPreference] = useState<{
    trustLevel: AgentTrust
    version: number
  }>()
  const [settings, setSettings] = useState<Settings>()
  const [usage, setUsage] = useState<Usage[]>([])
  const [error, setError] = useState<ErrorDescription>()
  const [pendingAction, setPendingAction] = useState<Action>()
  const [models, setModels] = useState<string[]>([])
  const [modelsClosing, setModelsClosing] = useState(false)
  const [check, setCheck] = useState<Check>()
  const [checkClosing, setCheckClosing] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const [removing, setRemoving] = useState<string>()
  const [selectionTarget, setSelectionTarget] = useState<string>()
  const pending = useRef(false)
  const focusAfterOperation = useRef<string | undefined>(undefined)
  const iconAttempts = useRef(new Set<string>())
  const controller = useRef<AbortController | null>(null)
  const clearResultTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const endOperation = useEffectEvent(() => onBusyChange(false))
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
      requestJson<Usage[]>('/api/v1/ai/usage', { signal: abort.signal }),
      requestJson<{ trustLevel: AgentTrust; version: number }>('/api/v1/ai/agent-preferences', {
        signal: abort.signal,
      }),
    ])
      .then(([data, counts, preference]) => {
        if (!abort.signal.aborted) {
          setSettings(data)
          setUsage(counts)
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
  }, [])

  useEffect(
    () => () => {
      if (clearResultTimer.current) clearTimeout(clearResultTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!deleting) return
    document.getElementById('ai-confirm-' + deleting)?.focus()
  }, [deleting])

  useEffect(() => {
    if (busy || !focusAfterOperation.current) return
    document.getElementById(focusAfterOperation.current)?.focus()
    focusAfterOperation.current = undefined
  }, [busy])

  function dismissResults() {
    if (clearResultTimer.current) {
      clearTimeout(clearResultTimer.current)
      clearResultTimer.current = undefined
    }
    if (!check && !models.length) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCheck(undefined)
      setCheckClosing(false)
      setModels([])
      setModelsClosing(false)
      return
    }
    if (check) setCheckClosing(true)
    if (models.length) setModelsClosing(true)
    clearResultTimer.current = setTimeout(() => {
      clearResultTimer.current = undefined
      setCheck(undefined)
      setCheckClosing(false)
      setModels([])
      setModelsClosing(false)
    }, closeDuration)
  }

  async function reload(signal: AbortSignal) {
    const [data, counts] = await Promise.all([
      requestJson<Settings>('/api/v1/ai/settings', { signal }),
      requestJson<Usage[]>('/api/v1/ai/usage', { signal }),
    ])
    if (!signal.aborted) {
      setSettings(data)
      setUsage(counts)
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
      try {
        const counts = await requestJson<Usage[]>('/api/v1/ai/usage', { signal: abort.signal })
        if (!abort.signal.aborted) setUsage(counts)
      } catch {
        // Preserve the original operation failure.
      }
    } finally {
      pending.current = false
      if (!abort.signal.aborted) {
        setPendingAction(undefined)
        onBusyChange(false)
      }
    }
  }

  function choose(selection: Selection) {
    if (pending.current) return
    setSelectionTarget(selection.connectionId ?? 'builtin')
    void run('select', async (signal) => {
      await requestJson('/api/v1/ai/selection', {
        method: 'PUT',
        body: JSON.stringify(selection),
        signal,
      })
      if (!signal.aborted) dismissResults()
      await reload(signal)
      if (!signal.aborted) focusAfterOperation.current = 'ai-selected'
    })
  }

  function remove(id: string) {
    void run('delete', async (signal) => {
      await requestJson('/api/v1/ai/connections/' + id, { method: 'DELETE', signal })
      if (signal.aborted) return
      setRemoving(id)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await new Promise<void>((resolve) => {
          const finish = () => {
            clearTimeout(timer)
            signal.removeEventListener('abort', finish)
            resolve()
          }
          const timer = setTimeout(finish, closeDuration)
          signal.addEventListener('abort', finish, { once: true })
        })
      }
      if (signal.aborted) return
      setSettings(
        (current) =>
          current && {
            ...current,
            connections: current.connections.filter((item) => item.id !== id),
          },
      )
      setRemoving(undefined)
      setDeleting(undefined)
      dismissResults()
      focusAfterOperation.current = 'ai-add'
      await reload(signal)
    })
  }

  // 确认删除时把焦点送进确认操作，取消后回到该行的删除入口
  function cancelDelete(id: string) {
    setDeleting(undefined)
    requestAnimationFrame(() => document.getElementById('ai-delete-' + id)?.focus())
  }

  function discover() {
    const active = settings?.selection
    void run('fetch', async (signal) => {
      const result = await requestJson<string[]>('/api/v1/ai/models', {
        method: 'POST',
        body: JSON.stringify(active),
        signal,
        timeoutMs: 10000,
      })
      if (!signal.aborted) {
        if (clearResultTimer.current) {
          clearTimeout(clearResultTimer.current)
          clearResultTimer.current = undefined
        }
        setModelsClosing(false)
        setModels(result)
      }
      await reload(signal)
    })
  }

  function runCheck() {
    const active = settings?.selection
    void run('check', async (signal) => {
      const result = await requestJson<Check>('/api/v1/ai/checks', {
        method: 'POST',
        body: JSON.stringify(active),
        signal,
        timeoutMs: 125000,
      })
      if (!signal.aborted) {
        if (clearResultTimer.current) {
          clearTimeout(clearResultTimer.current)
          clearResultTimer.current = undefined
        }
        setCheckClosing(false)
        setCheck(result)
      }
      await reload(signal)
    })
  }

  function changeTrust(trustLevel: AgentTrust) {
    if (!agentPreference) return
    void run('trust', async (signal) => {
      const updated = await requestJson<{ trustLevel: AgentTrust; version: number }>(
        '/api/v1/ai/agent-preferences',
        {
          method: 'PUT',
          body: JSON.stringify({
            operationId: crypto.randomUUID(),
            version: agentPreference.version,
            trustLevel,
          }),
          signal,
        },
      )
      if (!signal.aborted) setAgentPreference(updated)
    })
  }

  const active = settings?.selection
  const connection = settings?.connections.find((item) => item.id === active?.connectionId)

  function count(value: number | null) {
    return value === null ? '—' : formatNumber(value, locale)
  }

  if (!settings)
    return error ? <p className={styles.unavailable}>{t(($) => $.unavailable)}</p> : <AiLoading />

  const builtinName = settings.builtin.name || t(($) => $.builtin)
  const builtinActive = active?.source === 'BUILTIN'
  const currentReady = builtinActive
    ? settings.builtin.enabled
    : active?.source === 'BYOK' && connection !== undefined
  const currentName = builtinActive ? builtinName : (connection?.name ?? t(($) => $.notConfigured))
  const currentModel = builtinActive
    ? settings.builtin.enabled
      ? settings.builtin.model
      : t(($) => $.notConfigured)
    : (connection?.model ?? t(($) => $.notConfigured))
  const probeBusy = pendingAction === 'fetch' || pendingAction === 'check'

  return (
    <section className={styles.section} aria-labelledby="ai-title">
      <header className={styles.heading}>
        <div>
          <h2 id="ai-title">{t(($) => $.title)}</h2>
          <p>{t(($) => $.intro)}</p>
        </div>
        <Button
          id="ai-add"
          motion="sweep"
          disabled={busy}
          onClick={() => void navigate('/account/ai/connections/new')}
        >
          {t(($) => $.add)}
          <AddIcon />
        </Button>
      </header>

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
        <fieldset className={styles.groupBody} disabled={busy} aria-labelledby="ai-source-title">
          <div className={styles.listFrame}>
            <ul className={styles.list}>
              <li className={styles.entry}>
                <div className={styles.source} data-active={builtinActive || undefined}>
                  <ConnectionMark name={builtinName} baseUrl="" builtin />
                  <div className={styles.details}>
                    <div className={styles.identity}>
                      <OverflowText className={styles.name} text={builtinName} />
                      <span
                        className={styles.tag}
                        data-tone={settings.builtin.enabled ? undefined : 'warning'}
                      >
                        {settings.builtin.enabled
                          ? settings.builtin.model
                          : t(($) => $.notConfigured)}
                      </span>
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <SourceChoice
                      name={builtinName}
                      selected={builtinActive}
                      enabled={settings.builtin.enabled}
                      busy={pendingAction === 'select' && selectionTarget === 'builtin'}
                      onChoose={() => choose({ source: 'BUILTIN', connectionId: null })}
                    />
                  </div>
                </div>
              </li>
              {settings.connections.map((item) => {
                const selected = active?.source === 'BYOK' && active.connectionId === item.id
                const confirmingDelete = deleting === item.id
                return (
                  <li
                    key={item.id}
                    className={styles.entry}
                    data-removing={removing === item.id || undefined}
                    inert={removing === item.id || undefined}
                  >
                    <div className={styles.entryBody}>
                      <div className={styles.source} data-active={selected || undefined}>
                        <ConnectionMark name={item.name} baseUrl={item.baseUrl} icon={item.icon} />
                        <div className={styles.details}>
                          <div className={styles.identity}>
                            <OverflowText className={styles.name} text={item.name} />
                            <span className={styles.tag}>{item.model}</span>
                          </div>
                          <OverflowText className={styles.url} text={item.baseUrl} />
                        </div>
                        <div
                          className={styles.actionStage}
                          data-confirming={confirmingDelete || undefined}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape' && confirmingDelete && !busy) {
                              event.preventDefault()
                              event.stopPropagation()
                              cancelDelete(item.id)
                            }
                          }}
                        >
                          <div
                            className={styles.actions}
                            aria-hidden={confirmingDelete || undefined}
                            inert={confirmingDelete || undefined}
                          >
                            <SourceChoice
                              name={item.name}
                              selected={selected}
                              busy={pendingAction === 'select' && selectionTarget === item.id}
                              onChoose={() => choose({ source: 'BYOK', connectionId: item.id })}
                            />
                            <Tooltip content={t(($) => $.editSource, { name: item.name })}>
                              <Button
                                type="button"
                                className={`${styles.rowAction} ${styles.editAction}`}
                                aria-label={t(($) => $.editSource, { name: item.name })}
                                onClick={() => void navigate('/account/ai/connections/' + item.id)}
                              >
                                <span className={styles.actionContent}>
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M4.5 19.5l.8-3.5L16 5.3a2.1 2.1 0 0 1 3 3L8.3 18.7z" />
                                    <path d="M14.4 6.9l2.9 2.9" />
                                  </svg>
                                  {t(($) => $.edit)}
                                </span>
                              </Button>
                            </Tooltip>
                            <Tooltip content={t(($) => $.deleteSource, { name: item.name })}>
                              <Button
                                id={'ai-delete-' + item.id}
                                type="button"
                                className={`${styles.rowAction} ${styles.deleteAction}`}
                                aria-label={t(($) => $.deleteSource, { name: item.name })}
                                onClick={() => setDeleting(item.id)}
                              >
                                <span className={styles.actionContent}>
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <g className={styles.binLid}>
                                      <path d="M5 7h14M9.5 7V5.4c0-.8.6-1.4 1.4-1.4h2.2c.8 0 1.4.6 1.4 1.4V7" />
                                    </g>
                                    <g className={styles.binBody}>
                                      <path d="M10 11v5.5M14 11v5.5M6.8 7l.8 11.2a2 2 0 0 0 2 1.8h4.8a2 2 0 0 0 2-1.8L17.2 7" />
                                    </g>
                                  </svg>
                                  {t(($) => $.delete)}
                                </span>
                              </Button>
                            </Tooltip>
                          </div>
                          <div
                            className={`${styles.actions} ${styles.confirmActions}`}
                            role="group"
                            aria-label={t(($) => $.deleteSource, { name: item.name })}
                            aria-hidden={!confirmingDelete || undefined}
                            inert={!confirmingDelete || undefined}
                          >
                            <span className={styles.confirmText}>{t(($) => $.deleteConfirm)}</span>
                            <LoadingButton
                              id={'ai-confirm-' + item.id}
                              type="button"
                              className={`${styles.compact} ${styles.danger}`}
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
                              className={styles.compact}
                              motion="rise"
                              disabled={busy}
                              onClick={() => cancelDelete(item.id)}
                            >
                              {t(($) => $.cancel)}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
          {!settings.connections.length && <p className={styles.empty}>{t(($) => $.empty)}</p>}
        </fieldset>
      </section>

      <section className={styles.group} aria-labelledby="ai-test-title">
        <h3 className={styles.legend} id="ai-test-title">
          {t(($) => $.test)}
        </h3>
        <fieldset
          className={styles.groupBody}
          disabled={busy || !currentReady}
          aria-labelledby="ai-test-title"
        >
          <div className={styles.bench} data-probing={probeBusy || undefined}>
            <div className={styles.benchIdentity}>
              <span
                className={styles.benchOrb}
                data-state={currentReady ? undefined : 'warning'}
                aria-hidden="true"
              >
                <JioIcon
                  className={styles.benchIcon}
                  state={probeBusy ? 'thinking' : check && !checkClosing ? 'success' : 'idle'}
                />
              </span>
              <div className={styles.benchCopy}>
                <span className={styles.benchLabel}>{t(($) => $.currentSource)}</span>
                <p className={styles.benchName}>
                  <strong>{currentName}</strong>
                  <span className={styles.tag} data-tone={currentReady ? undefined : 'warning'}>
                    {currentModel}
                  </span>
                </p>
              </div>
            </div>
            <div className={styles.actions}>
              <LoadingButton
                type="button"
                className={styles.compact}
                motion="rise"
                busy={pendingAction === 'fetch'}
                busyLabel={t(($) => $.fetching)}
                onClick={discover}
              >
                {t(($) => $.fetchModels)}
              </LoadingButton>
              <LoadingButton
                type="button"
                className={welcomeStyles.submitButton}
                busy={pendingAction === 'check'}
                busyLabel={t(($) => $.testing)}
                onPointerEnter={setSubmitOrigin}
                onFocus={centerSubmitOrigin}
                onClick={runCheck}
              >
                <SubmitContent label={t(($) => $.check)} />
              </LoadingButton>
            </div>
          </div>
          <p className={styles.note}>{t(($) => $.testNote)}</p>
          {check && (
            <div
              className={styles.panelReveal}
              data-closing={checkClosing || undefined}
              inert={checkClosing || undefined}
              aria-hidden={checkClosing || undefined}
            >
              <div className={styles.panelRevealBody}>
                <div className={styles.result} role="status">
                  <p className={styles.reading}>
                    <LatencyReading
                      key={check.checkedAt}
                      value={check.durationMs}
                      locale={locale}
                    />
                    <span className={styles.unit}>MS</span>
                  </p>
                  <div className={styles.resultMeta}>
                    <strong>{check.model}</strong>
                    <time dateTime={check.checkedAt}>{date(check.checkedAt)}</time>
                  </div>
                </div>
              </div>
            </div>
          )}
          {!!models.length && (
            <div
              className={styles.panelReveal}
              data-closing={modelsClosing || undefined}
              inert={modelsClosing || undefined}
              aria-hidden={modelsClosing || undefined}
            >
              <div className={styles.panelRevealBody}>
                <div className={styles.models} role="status">
                  <div className={styles.modelsHead}>
                    <span>{t(($) => $.modelsFound)}</span>
                    <span className={styles.countBadge}>{formatNumber(models.length, locale)}</span>
                  </div>
                  <ul>
                    {models.map((model) => (
                      <li
                        key={model}
                        className={styles.tag}
                        data-active={currentModel === model || undefined}
                      >
                        {model}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </fieldset>
      </section>

      <section className={styles.group} aria-labelledby="ai-usage-title">
        <h3 className={styles.legend} id="ai-usage-title">
          {t(($) => $.usage)}
        </h3>
        {usage.length ? (
          <div className={styles.usage}>
            {usage.map((item) => {
              const current = item.source === active?.source
              const limit = item.limit
              return (
                <div
                  key={item.source}
                  className={styles.usageItem}
                  data-current={current || undefined}
                >
                  <div className={styles.usageHead}>
                    <h4>{item.source === 'BUILTIN' ? t(($) => $.builtin) : t(($) => $.byok)}</h4>
                    {current && <span className={styles.usageActive}>{t(($) => $.current)}</span>}
                    {limit === null && <span className={styles.tag}>{t(($) => $.unlimited)}</span>}
                  </div>
                  <div className={styles.usageReading}>
                    <span className={styles.usageMetric}>{t(($) => $.attempts)}</span>
                    <p className={styles.reading}>
                      <span className={styles.figure}>{formatNumber(item.attempts, locale)}</span>
                      {limit !== null && (
                        <span className={styles.limit}>/ {formatNumber(limit, locale)}</span>
                      )}
                    </p>
                  </div>
                  {limit !== null && limit > 0 && (
                    <div className={styles.meterTrack}>
                      <progress
                        className={styles.meter}
                        max={limit}
                        value={Math.min(item.attempts, limit)}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  <dl className={styles.usageFacts}>
                    <div>
                      <dt>{t(($) => $.outcomes)}</dt>
                      <dd>
                        <span className={styles.outcomeSuccess}>
                          {formatNumber(item.successes, locale)}
                        </span>
                        <span className={styles.factSlash}>/</span>
                        <span className={item.failures > 0 ? styles.outcomeFailure : undefined}>
                          {formatNumber(item.failures, locale)}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.tokens)}</dt>
                      <dd>
                        {count(item.inputTokens)} <span className={styles.factSlash}>/</span>{' '}
                        {count(item.outputTokens)}
                      </dd>
                    </div>
                    {item.globalLimit !== null && (
                      <div>
                        <dt>{t(($) => $.globalBudget)}</dt>
                        <dd>
                          {count(item.globalAttempts)} <span className={styles.factSlash}>/</span>{' '}
                          {formatNumber(item.globalLimit, locale)}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt>{t(($) => $.resets)}</dt>
                      <dd>
                        <time dateTime={item.resetsAt}>{date(item.resetsAt)}</time>
                      </dd>
                    </div>
                  </dl>
                </div>
              )
            })}
          </div>
        ) : (
          <p className={styles.empty}>{t(($) => $.noUsage)}</p>
        )}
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
          <div className={styles.group}>
            <span className={styles.loadingLegend}>
              <Skeleton />
            </span>
            <div className={styles.bench}>
              <div className={styles.benchIdentity}>
                <Skeleton shape="circle" />
                <div className={styles.benchCopy}>
                  <Skeleton />
                  <Skeleton />
                </div>
              </div>
              <div className={styles.actions}>
                <Skeleton shape="rectangle" />
              </div>
            </div>
            <Skeleton />
          </div>
          <div className={styles.group}>
            <span className={styles.loadingLegend}>
              <Skeleton />
            </span>
            <div className={styles.usage}>
              {[0, 1].map((index) => (
                <div className={styles.usageItem} key={index}>
                  <Skeleton />
                  <Skeleton />
                  <Skeleton />
                  <Skeleton />
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    />
  )
}
