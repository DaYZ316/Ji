import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { AgentTrustSelect, type AgentTrust } from '@/shared/jio/AgentTrustSelect'
import { JioIcon } from '@/shared/jio/JioIcon'
import { ConnectionMark } from './ConnectionMark'
import authStyles from './Account.module.css'
import welcomeStyles from './OAuth.module.css'
import styles from './AiSettings.module.css'

type Source = 'BUILTIN' | 'BYOK'
type Selection = { source: Source; connectionId: string | null }
type Connection = {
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
type Settings = {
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
type Action = 'save' | 'select' | 'fetch' | 'check' | 'delete' | 'trust'
const empty = { name: '', baseUrl: '', apiKey: '', model: '' }
const editorFields = ['name', 'model', 'baseUrl', 'apiKey'] as const
const wideFields: readonly string[] = ['baseUrl', 'apiKey']
const closeDuration = 500 // 与编辑面板、详情区收放使用的 --motion-resize 保持一致

// 复用 Welcome 主提交按钮的指针来源扩散与双箭头接替
function setSubmitOrigin(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--submit-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--submit-hover-y', `${event.clientY - rect.top}px`)
}

function centerSubmitOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--submit-hover-x', '50%')
  event.currentTarget.style.setProperty('--submit-hover-y', '50%')
}

function SubmitContent({ label }: { label: string }) {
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

function BackArrow({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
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

export function AiSettings({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation('ai')
  const { t: jioText } = useTranslation('jio')
  const locale = getLocale()
  const [agentPreference, setAgentPreference] = useState<{
    trustLevel: AgentTrust
    version: number
  }>()
  const [settings, setSettings] = useState<Settings>()
  const [usage, setUsage] = useState<Usage[]>([])
  const [error, setError] = useState<ErrorDescription>()
  const [pendingAction, setPendingAction] = useState<Action>()
  const [editing, setEditing] = useState<string | null | undefined>()
  const [editorClosing, setEditorClosing] = useState(false)
  const [form, setForm] = useState(empty)
  const [presetValue, setPresetValue] = useState('custom')
  const [models, setModels] = useState<string[]>([])
  const [modelsClosing, setModelsClosing] = useState(false)
  const [check, setCheck] = useState<Check>()
  const [checkClosing, setCheckClosing] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const pending = useRef(false)
  const iconAttempts = useRef(new Set<string>())
  const controller = useRef<AbortController | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const clearResultTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const nameInput = useRef<HTMLInputElement>(null)
  const sourceList = useRef<HTMLDivElement>(null)
  const sourceSignal = useRef<HTMLSpanElement>(null)
  const signalAnimation = useRef<Animation | null>(null)
  const signalTarget = useRef('')
  const fields = useFieldErrors(editorFields)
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
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (clearResultTimer.current) clearTimeout(clearResultTimer.current)
      signalAnimation.current?.cancel()
    },
    [],
  )

  useEffect(() => {
    if (!deleting) return
    document.getElementById('ai-confirm-' + deleting)?.focus()
  }, [deleting])

  const activeKey = settings
    ? `${settings.selection.source}:${settings.selection.connectionId ?? 'builtin'}:${settings.connections.length}:${editing ?? ''}:${deleting ?? ''}`
    : ''

  // 标志动效「信号切轨」：当前来源指示点沿左侧信号轨在行与行之间拉伸滑移，落地后回弹收稳
  useEffect(() => {
    const list = sourceList.current
    if (!list) return
    function place(animate: boolean) {
      const list = sourceList.current
      const rail = sourceSignal.current
      const row = list?.querySelector<HTMLElement>('[data-active]')
      if (!list || !rail || !row) return
      const listRect = list.getBoundingClientRect()
      const rowRect = row.getBoundingClientRect()
      const inset = 6
      const top = rowRect.top - listRect.top + inset
      const height = Math.max(24, rowRect.height - inset * 2)
      const key = `${Math.round(top)},${Math.round(height)}`
      if (signalTarget.current === key) return
      const old = rail.getBoundingClientRect()
      const oldTop = old.top - listRect.top
      const oldHeight = old.height
      const ready = rail.dataset.ready !== undefined
      signalAnimation.current?.cancel()
      signalAnimation.current = null
      signalTarget.current = key
      rail.dataset.ready = ''
      function settle() {
        rail?.style.setProperty('--signal-top', `${top}px`)
        rail?.style.setProperty('--signal-height', `${height}px`)
      }
      rail.style.setProperty('--signal-top', `${ready ? oldTop : top}px`)
      rail.style.setProperty('--signal-height', `${ready ? oldHeight : height}px`)
      if (
        !animate ||
        !ready ||
        Math.abs(top - oldTop) < 2 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        typeof rail.animate !== 'function'
      ) {
        settle()
        return
      }
      // The rail travels to the new row, stretching on the way and settling with a light overshoot.
      const animation = rail.animate(
        [
          { top: `${oldTop}px`, height: `${oldHeight}px`, offset: 0 },
          {
            top: `${(oldTop + top) / 2}px`,
            height: `${(oldHeight + height) / 2 + Math.abs(top - oldTop) * 0.35}px`,
            offset: 0.55,
          },
          { top: `${top}px`, height: `${height + 6}px`, offset: 0.82 },
          { top: `${top}px`, height: `${height}px`, offset: 1 },
        ],
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)',
        },
      )
      animation.onfinish = settle
      animation.oncancel = settle
      signalAnimation.current = animation
    }
    place(true)
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place(false))
    observer?.observe(list)
    for (const item of list.querySelectorAll('li')) observer?.observe(item)
    return () => observer?.disconnect()
  }, [activeKey])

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

  function resetEditor() {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = undefined
    }
    setEditing(undefined)
    setEditorClosing(false)
    setForm(empty)
    setPresetValue('custom')
    fields.clear()
  }

  function finishClose(wasAdding: boolean, id: string | null) {
    closeTimer.current = undefined
    resetEditor()
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (active && active !== document.body && active.isConnected) return
      const trigger = document.getElementById(wasAdding ? 'ai-add' : 'ai-edit-' + id)
      trigger?.focus()
    })
  }

  function closeEditor() {
    const wasAdding = editing === null
    const id = editing ?? null
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = undefined
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishClose(wasAdding, id)
      return
    }
    setEditorClosing(true)
    closeTimer.current = setTimeout(() => finishClose(wasAdding, id), closeDuration)
  }

  function edit(connection?: Connection) {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = undefined
    }
    setEditorClosing(false)
    setDeleting(undefined)
    const id = connection?.id ?? null
    if (editing === id && !editorClosing) {
      nameInput.current?.focus()
      return
    }
    const matchedPreset =
      connection &&
      settings?.presets.find(
        (preset) =>
          preset.id !== 'custom' &&
          preset.baseUrl.replace(/\/+$/, '') === connection.baseUrl.trim().replace(/\/+$/, ''),
      )
    setEditing(id)
    setPresetValue(matchedPreset?.id ?? 'custom')
    setForm(
      connection
        ? {
            name: connection.name,
            baseUrl: connection.baseUrl,
            model: connection.model,
            apiKey: '',
          }
        : empty,
    )
    fields.clear()
    requestAnimationFrame(() => nameInput.current?.focus())
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const affectsActive = editing !== null && editing === settings?.selection.connectionId
    const body = form
    void run('save', async (signal) => {
      await requestJson<Connection>('/api/v1/ai/connections' + (editing ? '/' + editing : ''), {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(body),
        signal,
      })
      if (!signal.aborted) {
        closeEditor()
        if (affectsActive) dismissResults()
      }
      await reload(signal)
    })
  }

  function choose(selection: Selection) {
    void run('select', async (signal) => {
      await requestJson('/api/v1/ai/selection', {
        method: 'PUT',
        body: JSON.stringify(selection),
        signal,
      })
      if (!signal.aborted) dismissResults()
      await reload(signal)
    })
  }

  function remove(id: string) {
    void run('delete', async (signal) => {
      await requestJson('/api/v1/ai/connections/' + id, { method: 'DELETE', signal })
      setDeleting(undefined)
      dismissResults()
      if (editing === id) resetEditor()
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
  const original = settings?.connections.find((item) => item.id === editing)
  const needsKey =
    editing === null ||
    (original !== undefined &&
      original.baseUrl.replace(/\/+$/, '') !== form.baseUrl.trim().replace(/\/+$/, ''))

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

  const editor = editing !== undefined && (
    <div
      id={editing === null ? 'ai-editor-new' : 'ai-editor-' + editing}
      className={styles.editorReveal}
      data-closing={editorClosing || undefined}
      inert={editorClosing || undefined}
      aria-hidden={editorClosing || undefined}
    >
      <div className={styles.editorBody}>
        <form
          className={styles.editor}
          onSubmit={save}
          onInvalidCapture={fields.onInvalid}
          onInputCapture={fields.onInput}
        >
          <div className={styles.editorHead}>
            <h4>{editing === null ? t(($) => $.add) : t(($) => $.edit)}</h4>
            {original && <span className={styles.editorTarget}>{original.name}</span>}
          </div>
          <FloatingField label={t(($) => $.preset)}>
            <SearchSelect
              value={presetValue}
              onChange={(event) => {
                const value = event.target.value
                setPresetValue(value)
                const preset = settings.presets.find((item) => item.id === value)
                if (preset) setForm((old) => ({ ...old, baseUrl: preset.baseUrl, apiKey: '' }))
              }}
            >
              {settings.presets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id === 'custom' ? t(($) => $.custom) : item.name}
                </option>
              ))}
            </SearchSelect>
          </FloatingField>
          <div className={styles.fields}>
            {editorFields.map((field) => (
              <div
                key={field}
                className={`${styles.field}${wideFields.includes(field) ? ' ' + styles.wide : ''}`}
              >
                <FloatingField label={t(($) => $[field])}>
                  <input
                    ref={field === 'name' ? nameInput : undefined}
                    {...fields.props(field)}
                    type={field === 'apiKey' ? 'password' : field === 'baseUrl' ? 'url' : 'text'}
                    autoComplete="off"
                    value={form[field]}
                    required={field !== 'apiKey' || needsKey}
                    maxLength={
                      field === 'apiKey'
                        ? 8192
                        : field === 'baseUrl'
                          ? 2048
                          : field === 'name'
                            ? 100
                            : 255
                    }
                    onChange={(event) => {
                      const next = event.target.value
                      setForm((old) => ({ ...old, [field]: next }))
                      if (field === 'baseUrl') {
                        const matched = settings.presets.find(
                          (item) =>
                            item.id !== 'custom' &&
                            item.baseUrl.replace(/\/+$/, '') === next.trim().replace(/\/+$/, ''),
                        )
                        setPresetValue(matched?.id ?? 'custom')
                      }
                    }}
                  />
                </FloatingField>
                <FieldFeedback name={field} error={fields.fields[field]} />
              </div>
            ))}
          </div>
          {!!models.length && (
            <div className={styles.quickModels}>
              <span className={styles.quickModelsLabel}>{t(($) => $.modelsFound)}</span>
              <div className={styles.modelPills}>
                {models.map((model) => {
                  const chosen = form.model === model
                  return (
                    <button
                      key={model}
                      type="button"
                      className={styles.modelPill}
                      aria-pressed={chosen}
                      disabled={busy}
                      onClick={() => {
                        setForm((old) => ({ ...old, model }))
                        fields.clear('model')
                      }}
                    >
                      {model}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          <ul className={styles.notes}>
            <li>{t(($) => $.keyNote)}</li>
            <li>{t(($) => $.urlNote)}</li>
          </ul>
          <div className={styles.editorActions}>
            <button
              type="button"
              className={`${authStyles.back} ${styles.inlineBack}`}
              disabled={busy}
              onClick={closeEditor}
            >
              <BackArrow className={authStyles.backArrow} />
              <span className={authStyles.backText}>{t(($) => $.cancel)}</span>
              <BackArrow className={authStyles.backArrowNext} />
            </button>
            <LoadingButton
              type="submit"
              className={welcomeStyles.submitButton}
              busy={pendingAction === 'save'}
              disabled={busy}
              busyLabel={t(($) => $.saving)}
              onPointerEnter={setSubmitOrigin}
              onFocus={centerSubmitOrigin}
            >
              <SubmitContent label={t(($) => $.save)} />
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  )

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
          aria-expanded={editing === null && !editorClosing}
          aria-controls="ai-editor-new"
          onClick={() => edit()}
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
          {editing === null && editor}
          <div ref={sourceList} className={styles.listFrame}>
            <span ref={sourceSignal} className={styles.signalRail} aria-hidden="true" />
            <ul className={styles.list}>
              <li className={styles.entry}>
                <div className={styles.source} data-active={builtinActive || undefined}>
                  <ConnectionMark name={builtinName} baseUrl="" builtin active={builtinActive} />
                  <div className={styles.details}>
                    <div className={styles.identity}>
                      <strong>{builtinName}</strong>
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
                    {builtinActive ? (
                      <span className={styles.currentTag}>{t(($) => $.selected)}</span>
                    ) : (
                      <Button
                        type="button"
                        className={styles.compact}
                        motion="rise"
                        disabled={!settings.builtin.enabled}
                        aria-label={t(($) => $.useSource, { name: builtinName })}
                        onClick={() => choose({ source: 'BUILTIN', connectionId: null })}
                      >
                        {t(($) => $.select)}
                      </Button>
                    )}
                  </div>
                </div>
              </li>
              {settings.connections.map((item) => {
                const selected = active?.source === 'BYOK' && active.connectionId === item.id
                const confirmingDelete = deleting === item.id
                return (
                  <li key={item.id} className={styles.entry}>
                    <div className={styles.source} data-active={selected || undefined}>
                      <ConnectionMark
                        name={item.name}
                        baseUrl={item.baseUrl}
                        icon={item.icon}
                        active={selected}
                      />
                      <div className={styles.details}>
                        <div className={styles.identity}>
                          <strong>{item.name}</strong>
                          <span className={styles.tag}>{item.model}</span>
                          {item.keySaved && (
                            <span className={styles.tag} data-tone="positive">
                              {t(($) => $.keySaved)}
                            </span>
                          )}
                        </div>
                        <p className={styles.url}>{item.baseUrl}</p>
                        {item.checkedAt !== null &&
                          item.checkedModel !== null &&
                          item.checkDurationMs !== null && (
                            <p className={styles.checked}>
                              {t(($) => $.lastCheck, {
                                model: item.checkedModel,
                                duration: formatNumber(item.checkDurationMs, locale),
                                time: date(item.checkedAt),
                              })}
                            </p>
                          )}
                      </div>
                      <div
                        className={styles.actionStage}
                        data-confirming={confirmingDelete || undefined}
                      >
                        <div
                          className={styles.actions}
                          aria-hidden={confirmingDelete || undefined}
                          inert={confirmingDelete || undefined}
                        >
                          {selected ? (
                            <span className={styles.currentTag}>{t(($) => $.selected)}</span>
                          ) : (
                            <Button
                              type="button"
                              className={styles.compact}
                              motion="rise"
                              aria-label={t(($) => $.useSource, { name: item.name })}
                              onClick={() => choose({ source: 'BYOK', connectionId: item.id })}
                            >
                              {t(($) => $.select)}
                            </Button>
                          )}
                          <Button
                            id={'ai-edit-' + item.id}
                            type="button"
                            className={styles.compact}
                            motion="rise"
                            aria-expanded={editing === item.id && !editorClosing}
                            aria-controls={'ai-editor-' + item.id}
                            aria-label={t(($) => $.editSource, { name: item.name })}
                            onClick={() =>
                              editing === item.id && !editorClosing ? closeEditor() : edit(item)
                            }
                          >
                            {t(($) => $.edit)}
                          </Button>
                          <Button
                            id={'ai-delete-' + item.id}
                            type="button"
                            className={`${styles.compact} ${styles.deleteTrigger}`}
                            motion="rise"
                            aria-label={t(($) => $.deleteSource, { name: item.name })}
                            onClick={() => setDeleting(item.id)}
                          >
                            {t(($) => $.delete)}
                          </Button>
                        </div>
                        <div
                          className={`${styles.actions} ${styles.confirmActions}`}
                          role="group"
                          aria-label={item.name}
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
                    {editing === item.id && editor}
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
          {!!models.length && editing === undefined && (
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
                      <Skeleton shape="rectangle" />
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
