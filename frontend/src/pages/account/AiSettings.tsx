import { SearchSelect } from '@/shared/ui/SearchSelect'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { AddIcon } from '@/shared/ui/AddIcon'
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { requestJson, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import styles from './AiSettings.module.css'
import { AgentTrustSelect, type AgentTrust } from '@/shared/jio/AgentTrustSelect'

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
  limit: number | null
  globalLimit: number | null
  globalAttempts: number | null
  inputTokens: number | null
  outputTokens: number | null
  resetsAt: string
}
type Check = { model: string; durationMs: number; checkedAt: string }
const empty = { name: '', baseUrl: '', apiKey: '', model: '' }

export function AiSettings({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const { t } = useTranslation('ai')
  const { t: jioText } = useTranslation('jio')
  const [agentPreference, setAgentPreference] = useState<{
    trustLevel: AgentTrust
    version: number
  }>()
  const [settings, setSettings] = useState<Settings>()
  const [usage, setUsage] = useState<Usage[]>([])
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<string | null | undefined>()
  const [form, setForm] = useState(empty)
  const [models, setModels] = useState<string[]>([])
  const [check, setCheck] = useState<Check>()
  const [deleting, setDeleting] = useState<string>()
  const pending = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const fields = useFieldErrors(['name', 'baseUrl', 'apiKey', 'model'] as const)
  const endOperation = useEffectEvent(() => onBusyChange(false))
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
  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    onBusyChange(true)
    setError(undefined)
    const abort = controller.current
    if (!abort || abort.signal.aborted) {
      pending.current = false
      setBusy(false)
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
        setBusy(false)
        onBusyChange(false)
      }
    }
  }
  function edit(connection?: Connection) {
    setEditing(connection?.id ?? null)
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
  }
  function save(event: FormEvent) {
    event.preventDefault()
    void run(async (signal) => {
      await requestJson<Connection>('/api/v1/ai/connections' + (editing ? '/' + editing : ''), {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form),
        signal,
      })
      if (!signal.aborted) {
        setEditing(undefined)
        setForm(empty)
        fields.clear()
      }
      await reload(signal)
    })
  }
  function choose(selection: Selection) {
    void run(async (signal) => {
      await requestJson('/api/v1/ai/selection', {
        method: 'PUT',
        body: JSON.stringify(selection),
        signal,
      })
      setCheck(undefined)
      setModels([])
      await reload(signal)
    })
  }
  const active = settings?.selection
  const connection = settings?.connections.find((item) => item.id === active?.connectionId)
  const original = settings?.connections.find((item) => item.id === editing)
  const needsKey =
    editing === null ||
    (original !== undefined &&
      original.baseUrl.replace(/\/+$/, '') !== form.baseUrl.trim().replace(/\/+$/, ''))
  if (!settings) return error ? <p>{t(($) => $.unavailable)}</p> : <AiLoading />
  const editor = editing !== undefined && (
    <form
      className={styles.editor}
      onSubmit={save}
      onInvalidCapture={fields.onInvalid}
      onInputCapture={fields.onInput}
    >
      <fieldset disabled={busy}>
        <legend>{editing ? t(($) => $.edit) : t(($) => $.add)}</legend>
        <div className={styles.fields}>
          <label className={styles.preset}>
            {t(($) => $.preset)}
            <SearchSelect
              aria-label={t(($) => $.preset)}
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
          </label>
          {(['name', 'baseUrl', 'apiKey', 'model'] as const).map((field) => (
            <div key={field} className={field === 'baseUrl' ? styles.wide : undefined}>
              <FloatingField label={t(($) => $[field])}>
                <input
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
                  onChange={(event) => setForm((old) => ({ ...old, [field]: event.target.value }))}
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
        <div className={styles.actions}>
          <LoadingButton type="submit" busy={busy} busyLabel={t(($) => $.saving)}>
            {t(($) => $.save)}
          </LoadingButton>
          <button
            type="button"
            className={styles.pill}
            onClick={() => {
              setEditing(undefined)
              setForm(empty)
            }}
          >
            {t(($) => $.cancel)}
          </button>
        </div>
      </fieldset>
    </form>
  )
  const builtinActive = active?.source === 'BUILTIN'
  return (
    <section className={styles.section} aria-labelledby="ai-title">
      <header className={styles.heading}>
        <h2 id="ai-title">{t(($) => $.title)}</h2>
        <p>{t(($) => $.intro)}</p>
      </header>
      {agentPreference && (
        <fieldset className={styles.group} disabled={busy}>
          <AgentTrustSelect
            account
            value={agentPreference.trustLevel}
            disabled={busy}
            onChange={(trustLevel) => {
              void run(async (signal) => {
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
                setAgentPreference(updated)
              })
            }}
          />
          <p>{jioText(($) => $.trustHelp)}</p>
        </fieldset>
      )}
      <fieldset className={styles.group} disabled={busy}>
        <legend>{t(($) => $.source)}</legend>
        <div className={styles.list}>
          <div className={styles.source} data-active={builtinActive || undefined}>
            <span className={styles.marker} aria-hidden="true" />
            <div className={styles.details}>
              <strong>{settings.builtin.name}</strong>
              <div className={styles.meta}>
                <span className={styles.tag}>
                  {settings.builtin.enabled ? settings.builtin.model : t(($) => $.notConfigured)}
                </span>
              </div>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.pill}
                aria-pressed={builtinActive}
                onClick={() => choose({ source: 'BUILTIN', connectionId: null })}
              >
                {builtinActive ? t(($) => $.selected) : t(($) => $.select)}
              </button>
            </div>
          </div>
          {settings.connections.map((item) => {
            const selected = active?.source === 'BYOK' && active.connectionId === item.id
            return (
              <div key={item.id} className={styles.entry}>
                <div className={styles.source} data-active={selected || undefined}>
                  <span className={styles.marker} aria-hidden="true" />
                  <div className={styles.details}>
                    <strong>{item.name}</strong>
                    <p className={styles.url}>{item.baseUrl}</p>
                    <div className={styles.meta}>
                      <span className={styles.tag}>{item.model}</span>
                      {item.keySaved && <span className={styles.tag}>{t(($) => $.keySaved)}</span>}
                    </div>
                    {item.checkedAt &&
                      item.checkedModel !== null &&
                      item.checkDurationMs !== null && (
                        <p className={styles.checked}>
                          {t(($) => $.lastCheck, {
                            model: item.checkedModel,
                            duration: item.checkDurationMs,
                            time: new Date(item.checkedAt).toLocaleString(),
                          })}
                        </p>
                      )}
                  </div>
                  {deleting === item.id ? (
                    <div className={styles.actions} role="group" aria-label={item.name}>
                      <span className={styles.confirmText}>{t(($) => $.deleteConfirm)}</span>
                      <button
                        type="button"
                        className={`${styles.pill} ${styles.danger}`}
                        onClick={() =>
                          void run(async (signal) => {
                            await requestJson('/api/v1/ai/connections/' + item.id, {
                              method: 'DELETE',
                              signal,
                            })
                            setDeleting(undefined)
                            setCheck(undefined)
                            setModels([])
                            if (editing === item.id) {
                              setEditing(undefined)
                              setForm(empty)
                            }
                            await reload(signal)
                          })
                        }
                      >
                        {t(($) => $.confirm)}
                      </button>
                      <button
                        type="button"
                        className={styles.pill}
                        onClick={() => setDeleting(undefined)}
                      >
                        {t(($) => $.cancel)}
                      </button>
                    </div>
                  ) : (
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.pill}
                        aria-pressed={selected}
                        onClick={() => choose({ source: 'BYOK', connectionId: item.id })}
                      >
                        {selected ? t(($) => $.selected) : t(($) => $.select)}
                      </button>
                      <button
                        type="button"
                        className={styles.pill}
                        aria-expanded={editing === item.id}
                        onClick={() => edit(item)}
                      >
                        {t(($) => $.edit)}
                      </button>
                      <button
                        type="button"
                        className={styles.pill}
                        onClick={() => setDeleting(item.id)}
                      >
                        {t(($) => $.delete)}
                      </button>
                    </div>
                  )}
                </div>
                {editing === item.id && editor}
              </div>
            )
          })}
        </div>
        {!settings.connections.length && <p className={styles.empty}>{t(($) => $.empty)}</p>}
        {editing === null ? (
          editor
        ) : (
          <button type="button" className={`${styles.pill} ${styles.add}`} onClick={() => edit()}>
            {t(($) => $.add)} <AddIcon />
          </button>
        )}
      </fieldset>
      <fieldset
        className={styles.group}
        disabled={busy || (builtinActive && !settings.builtin.enabled)}
      >
        <legend>{t(($) => $.test)}</legend>
        <div className={styles.testHead}>
          <p className={styles.current}>
            <span>{t(($) => $.currentSource)}</span>
            <strong>{builtinActive ? settings.builtin.name : connection?.name}</strong>
            <span className={styles.tag}>
              {builtinActive ? settings.builtin.model : connection?.model}
            </span>
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.pill}
              onClick={() =>
                void run(async (signal) => {
                  const result = await requestJson<string[]>('/api/v1/ai/models', {
                    method: 'POST',
                    body: JSON.stringify(active),
                    signal,
                    timeoutMs: 10000,
                  })
                  setModels(result)
                  await reload(signal)
                })
              }
            >
              {t(($) => $.fetchModels)}
            </button>
            <LoadingButton
              type="button"
              busy={busy}
              busyLabel={t(($) => $.testing)}
              onClick={() =>
                void run(async (signal) => {
                  setCheck(undefined)
                  const result = await requestJson<Check>('/api/v1/ai/checks', {
                    method: 'POST',
                    body: JSON.stringify(active),
                    signal,
                    timeoutMs: 125000,
                  })
                  setCheck(result)
                  await reload(signal)
                })
              }
            >
              {t(($) => $.check)}
            </LoadingButton>
          </div>
        </div>
        <p className={styles.note}>{t(($) => $.testNote)}</p>
        {check && (
          <div className={styles.result} role="status">
            <p className={styles.reading}>
              <span className={styles.figure}>{check.durationMs}</span>
              <span className={styles.unit}>ms</span>
            </p>
            <p>
              <strong>{check.model}</strong>
              <span>{new Date(check.checkedAt).toLocaleString()}</span>
            </p>
          </div>
        )}
        {!!models.length && (
          <div className={styles.models}>
            <p>{t(($) => $.modelsFound)}</p>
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
      <section className={styles.group} aria-labelledby="ai-usage-title">
        <h3 id="ai-usage-title">{t(($) => $.usage)}</h3>
        <dl className={styles.usage}>
          {usage.map((item) => (
            <div key={item.source} className={styles.usageItem}>
              <dt>{item.source === 'BUILTIN' ? t(($) => $.builtin) : t(($) => $.byok)}</dt>
              <dd className={styles.reading}>
                <span className={styles.figure}>{item.attempts}</span>
                <span className={styles.limit}>/ {item.limit ?? t(($) => $.unlimited)}</span>
              </dd>
              <dd>
                {t(($) => $.tokens)} {item.inputTokens ?? '—'} / {item.outputTokens ?? '—'}
              </dd>
              {item.globalLimit !== null && (
                <dd>
                  {t(($) => $.globalBudget)} {item.globalAttempts} / {item.globalLimit}
                </dd>
              )}
              <dd>
                {t(($) => $.resets)} {new Date(item.resetsAt).toLocaleString()}
              </dd>
            </div>
          ))}
        </dl>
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
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.group}>
            <Skeleton />
            <div className={styles.list}>
              {[0, 1].map((index) => (
                <div className={styles.source} key={index}>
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
              ))}
            </div>
          </div>
          <div className={styles.group}>
            <Skeleton />
            <div className={styles.testHead}>
              <Skeleton />
              <div className={styles.actions}>
                <Skeleton shape="rectangle" />
                <Skeleton shape="rectangle" />
              </div>
            </div>
          </div>
          <div className={styles.group}>
            <Skeleton />
            <div className={styles.usage}>
              {[0, 1].map((index) => (
                <div className={styles.usageItem} key={index}>
                  <Skeleton />
                  <Skeleton shape="rectangle" />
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
