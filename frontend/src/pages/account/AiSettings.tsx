import { SearchSelect } from '@/shared/ui/SearchSelect'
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
    ])
      .then(([data, counts]) => {
        if (!abort.signal.aborted) {
          setSettings(data)
          setUsage(counts)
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
      const result = await requestJson<Connection>(
        '/api/v1/ai/connections' + (editing ? '/' + editing : ''),
        {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(form),
          signal,
        },
      )
      setEditing(result.id)
      setForm({ name: result.name, baseUrl: result.baseUrl, model: result.model, apiKey: '' })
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
  if (!settings)
    return <p aria-live="polite">{error ? t(($) => $.unavailable) : t(($) => $.loading)}</p>
  return (
    <section className={styles.section} aria-labelledby="ai-title">
      <h2 id="ai-title">{t(($) => $.title)}</h2>
      <p>{t(($) => $.intro)}</p>
      <fieldset disabled={busy}>
        <legend>{t(($) => $.source)}</legend>
        <div className={styles.row}>
          <div>
            <strong>{settings.builtin.name}</strong>
            <p>{settings.builtin.enabled ? settings.builtin.model : t(($) => $.notConfigured)}</p>
          </div>
          <button
            type="button"
            aria-pressed={active?.source === 'BUILTIN'}
            onClick={() => choose({ source: 'BUILTIN', connectionId: null })}
          >
            {active?.source === 'BUILTIN' ? t(($) => $.selected) : t(($) => $.select)}
          </button>
        </div>
        {settings.connections.map((item) => (
          <div key={item.id} className={styles.row}>
            <div className={styles.details}>
              <strong>{item.name}</strong>
              <p>{item.baseUrl}</p>
              <p>
                {item.model} · {t(($) => $.keySaved)}
              </p>
              {item.checkedAt && (
                <p>
                  {item.checkedModel} · {item.checkDurationMs} ms ·{' '}
                  {new Date(item.checkedAt).toLocaleString()}
                </p>
              )}
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                aria-pressed={active?.source === 'BYOK' && active.connectionId === item.id}
                onClick={() => choose({ source: 'BYOK', connectionId: item.id })}
              >
                {active?.source === 'BYOK' && active.connectionId === item.id
                  ? t(($) => $.selected)
                  : t(($) => $.select)}
              </button>
              <button type="button" onClick={() => edit(item)}>
                {t(($) => $.edit)}
              </button>
              <button type="button" onClick={() => setDeleting(item.id)}>
                {t(($) => $.delete)}
              </button>
              {deleting === item.id && (
                <>
                  <span>{t(($) => $.deleteConfirm)}</span>
                  <button
                    type="button"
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
                  <button type="button" onClick={() => setDeleting(undefined)}>
                    {t(($) => $.cancel)}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {!settings.connections.length && <p>{t(($) => $.empty)}</p>}
        <button type="button" onClick={() => edit()}>
          {t(($) => $.add)} <AddIcon />
        </button>
      </fieldset>
      {editing !== undefined && (
        <form onSubmit={save} onInvalidCapture={fields.onInvalid} onInputCapture={fields.onInput}>
          <fieldset disabled={busy}>
            <legend>{editing ? t(($) => $.edit) : t(($) => $.add)}</legend>
            <label>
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
              <div key={field}>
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
                    onChange={(event) =>
                      setForm((old) => ({ ...old, [field]: event.target.value }))
                    }
                  />
                </FloatingField>
                <FieldFeedback name={field} error={fields.fields[field]} />
              </div>
            ))}
            <datalist id="ai-models">
              {models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
            <p>{t(($) => $.keyNote)}</p>
            <p>{t(($) => $.urlNote)}</p>
            <div className={styles.actions}>
              <LoadingButton type="submit" busy={busy} busyLabel={t(($) => $.saving)}>
                {t(($) => $.save)}
              </LoadingButton>
              <button
                type="button"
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
      )}
      <fieldset disabled={busy || (active?.source === 'BUILTIN' && !settings.builtin.enabled)}>
        <legend>{t(($) => $.test)}</legend>
        <p>
          {active?.source === 'BYOK' ? connection?.name : settings.builtin.name} ·{' '}
          {active?.source === 'BYOK' ? connection?.model : settings.builtin.model}
        </p>
        <p>{t(($) => $.testNote)}</p>
        <div className={styles.actions}>
          <button
            type="button"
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
        {!!models.length && (
          <p>
            {t(($) => $.modelsFound)}: {models.join('、')}
          </p>
        )}
        {check && (
          <p role="status">
            {check.model} · {check.durationMs} ms · {new Date(check.checkedAt).toLocaleString()}
          </p>
        )}
      </fieldset>
      <div>
        <h3>{t(($) => $.usage)}</h3>
        {usage.map((item) => (
          <p key={item.source}>
            {item.source === 'BUILTIN' ? t(($) => $.builtin) : t(($) => $.byok)}: {item.attempts} /{' '}
            {item.limit ?? t(($) => $.unlimited)} · {t(($) => $.tokens)}: {item.inputTokens ?? '—'}{' '}
            / {item.outputTokens ?? '—'} · {t(($) => $.resets)}{' '}
            {new Date(item.resetsAt).toLocaleString()}
            {item.globalLimit !== null && (
              <>
                {' '}
                · {t(($) => $.globalBudget)}: {item.globalAttempts} / {item.globalLimit}
              </>
            )}
          </p>
        ))}
      </div>
    </section>
  )
}
