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
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { AgentTrustSelect, type AgentTrust } from '@/shared/jio/AgentTrustSelect'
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
const closeDuration = 500 // 与编辑面板收放使用的 --motion-resize 保持一致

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
  const [models, setModels] = useState<string[]>([])
  const [check, setCheck] = useState<Check>()
  const [deleting, setDeleting] = useState<string>()
  const pending = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const nameInput = useRef<HTMLInputElement>(null)
  const fields = useFieldErrors(editorFields)
  const endOperation = useEffectEvent(() => onBusyChange(false))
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
    },
    [],
  )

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
    const id = connection?.id ?? null
    if (editing === id && !editorClosing) {
      nameInput.current?.focus()
      return
    }
    setEditing(id)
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
    void run('save', async (signal) => {
      await requestJson<Connection>('/api/v1/ai/connections' + (editing ? '/' + editing : ''), {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form),
        signal,
      })
      if (!signal.aborted) {
        closeEditor()
        if (affectsActive) {
          setCheck(undefined)
          setModels([])
        }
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
      if (!signal.aborted) {
        setCheck(undefined)
        setModels([])
      }
      await reload(signal)
    })
  }

  function remove(id: string) {
    void run('delete', async (signal) => {
      await requestJson('/api/v1/ai/connections/' + id, { method: 'DELETE', signal })
      setDeleting(undefined)
      setCheck(undefined)
      setModels([])
      if (editing === id) resetEditor()
      await reload(signal)
    })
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
      if (!signal.aborted) setModels(result)
      await reload(signal)
    })
  }

  function runCheck() {
    const active = settings?.selection
    void run('check', async (signal) => {
      setCheck(undefined)
      const result = await requestJson<Check>('/api/v1/ai/checks', {
        method: 'POST',
        body: JSON.stringify(active),
        signal,
        timeoutMs: 125000,
      })
      if (!signal.aborted) setCheck(result)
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

  const editor = editing !== undefined && (
    <div className={styles.editorReveal} data-closing={editorClosing || undefined}>
      <div className={styles.editorBody}>
        <form
          className={styles.editor}
          onSubmit={save}
          onInvalidCapture={fields.onInvalid}
          onInputCapture={fields.onInput}
        >
          <div className={styles.editorHead}>
            <h4>{editing === null ? t(($) => $.add) : t(($) => $.edit)}</h4>
            {original && <span>{original.name}</span>}
          </div>
          <FloatingField label={t(($) => $.preset)}>
            <SearchSelect
              defaultValue="custom"
              onChange={(event) => {
                const preset = settings.presets.find((item) => item.id === event.target.value)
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
                    list={field === 'model' ? 'ai-models' : undefined}
                    onChange={(event) =>
                      setForm((old) => ({ ...old, [field]: event.target.value }))
                    }
                  />
                </FloatingField>
                <FieldFeedback name={field} error={fields.fields[field]} />
              </div>
            ))}
          </div>
          <datalist id="ai-models">
            {models.map((model) => (
              <option key={model} value={model} />
            ))}
          </datalist>
          <ul className={styles.notes}>
            <li>{t(($) => $.keyNote)}</li>
            <li>{t(($) => $.urlNote)}</li>
          </ul>
          <div className={styles.editorActions}>
            <LoadingButton
              type="submit"
              busy={pendingAction === 'save'}
              disabled={busy}
              busyLabel={t(($) => $.saving)}
            >
              {t(($) => $.save)}
            </LoadingButton>
            <Button
              type="button"
              className={styles.compact}
              motion="rise"
              disabled={busy}
              onClick={closeEditor}
            >
              {t(($) => $.cancel)}
            </Button>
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
        {editing === undefined && (
          <Button id="ai-add" motion="sweep" disabled={busy} onClick={() => edit()}>
            {t(($) => $.add)}
            <AddIcon />
          </Button>
        )}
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
          <ul className={styles.list}>
            <li className={styles.entry}>
              <div className={styles.source} data-active={builtinActive || undefined}>
                <span className={styles.marker} aria-hidden="true" />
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
              return (
                <li key={item.id} className={styles.entry}>
                  <div className={styles.source} data-active={selected || undefined}>
                    <span className={styles.marker} aria-hidden="true" />
                    <div className={styles.details}>
                      <div className={styles.identity}>
                        <strong>{item.name}</strong>
                        <span className={styles.tag}>{item.model}</span>
                        {item.keySaved && (
                          <span className={styles.tag}>{t(($) => $.keySaved)}</span>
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
                    {deleting === item.id ? (
                      <div className={styles.actions} role="group" aria-label={item.name}>
                        <span className={styles.confirmText}>{t(($) => $.deleteConfirm)}</span>
                        <LoadingButton
                          type="button"
                          className={`${styles.compact} ${styles.danger}`}
                          busy={pendingAction === 'delete'}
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
                          onClick={() => setDeleting(undefined)}
                        >
                          {t(($) => $.cancel)}
                        </Button>
                      </div>
                    ) : (
                      <div className={styles.actions}>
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
                          aria-expanded={editing === item.id}
                          aria-label={t(($) => $.editSource, { name: item.name })}
                          onClick={() => edit(item)}
                        >
                          {t(($) => $.edit)}
                        </Button>
                        <Button
                          type="button"
                          className={styles.compact}
                          motion="rise"
                          aria-label={t(($) => $.deleteSource, { name: item.name })}
                          onClick={() => setDeleting(item.id)}
                        >
                          {t(($) => $.delete)}
                        </Button>
                      </div>
                    )}
                  </div>
                  {editing === item.id && editor}
                </li>
              )
            })}
          </ul>
          {!settings.connections.length && <p className={styles.empty}>{t(($) => $.empty)}</p>}
          {editing === null && editor}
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
          <div className={styles.bench}>
            <div className={styles.benchIdentity}>
              <span
                className={styles.liveDot}
                data-state={currentReady ? undefined : 'warning'}
                aria-hidden="true"
              />
              <div className={styles.benchCopy}>
                <span className={styles.benchLabel}>{t(($) => $.currentSource)}</span>
                <p className={styles.benchName}>
                  <strong>{currentName}</strong>
                  <span className={styles.tag}>{currentModel}</span>
                </p>
              </div>
            </div>
            <div className={styles.actions}>
              <LoadingButton
                type="button"
                className={styles.compact}
                busy={pendingAction === 'fetch'}
                busyLabel={t(($) => $.fetching)}
                onClick={discover}
              >
                {t(($) => $.fetchModels)}
              </LoadingButton>
              <LoadingButton
                type="button"
                busy={pendingAction === 'check'}
                busyLabel={t(($) => $.testing)}
                onClick={runCheck}
              >
                {t(($) => $.check)}
              </LoadingButton>
            </div>
          </div>
          <p className={styles.note}>{t(($) => $.testNote)}</p>
          {check && (
            <div className={styles.result} role="status">
              <p className={styles.reading}>
                <span className={styles.figure}>{formatNumber(check.durationMs, locale)}</span>
                <span className={styles.unit}>MS</span>
              </p>
              <div className={styles.resultMeta}>
                <strong>{check.model}</strong>
                <time dateTime={check.checkedAt}>{date(check.checkedAt)}</time>
              </div>
            </div>
          )}
          {!!models.length && (
            <div className={styles.models} role="status">
              <div className={styles.modelsHead}>
                <span>{t(($) => $.modelsFound)}</span>
                <span className={styles.tag}>{formatNumber(models.length, locale)}</span>
              </div>
              <ul>
                {models.map((model) => (
                  <li key={model} className={styles.tag}>
                    {model}
                  </li>
                ))}
              </ul>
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
                <div key={item.source} className={styles.usageItem}>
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
                    <progress
                      className={styles.meter}
                      max={limit}
                      value={Math.min(item.attempts, limit)}
                      aria-hidden="true"
                    />
                  )}
                  <dl className={styles.usageFacts}>
                    <div>
                      <dt>{t(($) => $.outcomes)}</dt>
                      <dd>
                        {formatNumber(item.successes, locale)} /{' '}
                        {formatNumber(item.failures, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.tokens)}</dt>
                      <dd>
                        {count(item.inputTokens)} / {count(item.outputTokens)}
                      </dd>
                    </div>
                    {item.globalLimit !== null && (
                      <div>
                        <dt>{t(($) => $.globalBudget)}</dt>
                        <dd>
                          {count(item.globalAttempts)} / {formatNumber(item.globalLimit, locale)}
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
