import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { ConnectionMark } from './ConnectionMark'
import {
  SubmitContent,
  type Connection,
  type ModelOption,
  type Preset,
  type Protocol,
  type Settings,
} from './AiSettings'
import { centerSubmitOrigin, setSubmitOrigin } from './submitMotion'
import accountStyles from './AccountWorkspace.module.css'
import welcomeStyles from './OAuth.module.css'
import settingsStyles from './AiSettings.module.css'
import styles from './AiConnectionPage.module.css'

type Form = {
  provider: string
  name: string
  baseUrl: string
  apiKey: string
  model: string
  protocol: Protocol
  modelCatalogUrl: string
}
const empty: Form = {
  provider: 'custom',
  name: '',
  baseUrl: '',
  apiKey: '',
  model: '',
  protocol: 'CHAT_COMPLETIONS',
  modelCatalogUrl: '',
}
const protocols: Protocol[] = ['CHAT_COMPLETIONS', 'RESPONSES', 'ANTHROPIC_MESSAGES']
const editorFields = ['name', 'model', 'baseUrl', 'apiKey', 'protocol', 'modelCatalogUrl'] as const
const hiddenFields: readonly string[] = ['baseUrl', 'protocol', 'modelCatalogUrl']
const sourcesPath = '/account#ai'
const normalized = (value: string) => value.trim().replace(/\/+$/, '')
const modelLabel = (model: ModelOption) =>
  model.name && model.name !== model.id ? `${model.name} · ${model.id}` : model.id
// 厂商名称按界面语言显示：品牌名保留原文，括号中的地区与计费方式本地化
function presetName(preset: Preset, t: TFunction<'ai'>) {
  switch (preset.id) {
    case 'openai':
      return t(($) => $.providerNames.openai)
    case 'anthropic':
      return t(($) => $.providerNames.anthropic)
    case 'deepseek':
      return t(($) => $.providerNames.deepseek)
    case 'bailian':
      return t(($) => $.providerNames.bailian)
    case 'bailian-intl':
      return t(($) => $.providerNames.bailianIntl)
    case 'siliconflow':
      return t(($) => $.providerNames.siliconflow)
    case 'zhipu':
      return t(($) => $.providerNames.zhipu)
    case 'kimi':
      return t(($) => $.providerNames.kimi)
    case 'kimi-intl':
      return t(($) => $.providerNames.kimiIntl)
    case 'minimax':
      return t(($) => $.providerNames.minimax)
    case 'minimax-intl':
      return t(($) => $.providerNames.minimaxIntl)
    case 'openrouter':
      return t(($) => $.providerNames.openrouter)
    case 'opencode-zen':
      return t(($) => $.providerNames.opencodeZen)
    case 'opencode-go':
      return t(($) => $.providerNames.opencodeGo)
    default:
      return preset.name
  }
}

export function AiConnectionPage() {
  const { id } = useParams()
  const adding = id === undefined
  const navigate = useNavigate()
  const { t } = useTranslation('ai')
  const locale = getLocale()
  const [settings, setSettings] = useState<Settings>()
  const [error, setError] = useState<ErrorDescription>()
  const [form, setForm] = useState<Form>(empty)
  const [presetValue, setPresetValue] = useState('custom')
  const [models, setModels] = useState<ModelOption[]>([])
  const [manual, setManual] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const fields = useFieldErrors(editorFields)
  const nameInput = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)
  const preview = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  useErrorNotification('ai-connection', error)

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    requestJson<Settings>('/api/v1/ai/settings', { signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted) return
        setSettings(data)
        const connection = id ? data.connections.find((item) => item.id === id) : undefined
        if (connection) {
          const matched = data.presets.find(
            (preset) =>
              preset.id !== 'custom' &&
              preset.provider === connection.provider &&
              preset.protocol === connection.protocol &&
              normalized(preset.baseUrl) === normalized(connection.baseUrl),
          )
          setForm({
            provider: connection.provider,
            name: connection.name,
            baseUrl: connection.baseUrl,
            model: connection.model,
            apiKey: '',
            protocol: connection.protocol,
            modelCatalogUrl: connection.modelCatalogUrl ?? '',
          })
          setPresetValue(matched?.id ?? 'custom')
          setSettingsOpen(matched === undefined)
        }
        setReady(true)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => abort.abort()
  }, [id])

  useEffect(() => {
    if (ready) requestAnimationFrame(() => nameInput.current?.focus())
  }, [ready])

  useEffect(
    () => () => {
      controller.current?.abort()
      preview.current?.abort()
      sequence.current++
    },
    [],
  )

  const connection = settings?.connections.find((item) => item.id === id)
  const missing = ready && !adding && connection === undefined
  useEffect(() => {
    if (ready && !adding && connection === undefined) void navigate(sourcesPath, { replace: true })
  }, [adding, connection, navigate, ready])

  const needsKey = !connection || normalized(connection.baseUrl) !== normalized(form.baseUrl)

  function stopPreview() {
    sequence.current++
    preview.current?.abort()
    preview.current = null
    setFetching((current) => (current ? false : current))
    setModels((current) => (current.length ? [] : current))
    setManual(false)
  }

  function reset(next: Form) {
    stopPreview()
    setForm(next)
  }

  function choosePreset(value: string) {
    setPresetValue(value)
    const preset = settings?.presets.find((item) => item.id === value)
    if (!preset) return
    if (preset.id === 'custom') {
      reset({ ...empty })
      setSettingsOpen(true)
      return
    }
    reset({
      provider: preset.provider,
      name: presetName(preset, t),
      baseUrl: preset.baseUrl,
      apiKey: '',
      model: '',
      protocol: preset.protocol,
      modelCatalogUrl: preset.modelCatalogUrl ?? '',
    })
  }

  function update(field: keyof Form, value: string) {
    setForm((old) => ({ ...old, [field]: value }))
    if (
      field === 'baseUrl' ||
      field === 'apiKey' ||
      field === 'protocol' ||
      field === 'modelCatalogUrl'
    ) {
      stopPreview()
      if (field === 'baseUrl' && settings) {
        const matched = settings.presets.find(
          (preset) => preset.id !== 'custom' && normalized(preset.baseUrl) === normalized(value),
        )
        setPresetValue(matched?.id ?? 'custom')
      }
    }
  }

  function chooseModel(value: string) {
    if (value === '__manual__') {
      setManual(true)
      return
    }
    const selected = models.find((item) => item.id === value)
    if (!selected) return
    setForm((old) => ({
      ...old,
      model: selected.id,
      protocol: selected.protocol ?? old.protocol,
      baseUrl: selected.baseUrl ?? old.baseUrl,
    }))
  }

  async function discover() {
    if (fetching || saving || !form.baseUrl.trim()) return
    const current = ++sequence.current
    preview.current?.abort()
    const abort = new AbortController()
    preview.current = abort
    setFetching(true)
    setError(undefined)
    try {
      const result = await requestJson<{
        models: ModelOption[]
        baseUrl: string
        modelCatalogUrl: string
      }>('/api/v1/ai/models/preview', {
        method: 'POST',
        body: JSON.stringify({
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          protocol: form.protocol,
          modelCatalogUrl: form.modelCatalogUrl || null,
          connectionId:
            connection && normalized(connection.baseUrl) === normalized(form.baseUrl)
              ? connection.id
              : null,
        }),
        signal: abort.signal,
        timeoutMs: 15000,
      })
      if (abort.signal.aborted || current !== sequence.current) return
      setForm((old) => ({
        ...old,
        baseUrl: result.baseUrl,
        modelCatalogUrl: result.modelCatalogUrl,
      }))
      setModels(result.models)
      setManual(!result.models.some((item) => item.id === form.model))
    } catch (failure) {
      if (abort.signal.aborted || current !== sequence.current) return
      setError(describeError(failure))
    } finally {
      if (current === sequence.current) setFetching(false)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (saving || missing) return
    setSaving(true)
    setError(undefined)
    const abort = new AbortController()
    controller.current = abort
    requestJson<Connection>('/api/v1/ai/connections' + (id ? '/' + id : ''), {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(form),
      signal: abort.signal,
    })
      .then(() => {
        if (!abort.signal.aborted) void navigate(sourcesPath)
      })
      .catch((failure: unknown) => {
        if (abort.signal.aborted) return
        setSaving(false)
        setError(fields.accept(failure))
      })
  }

  function invalid(event: FormEvent<HTMLFormElement>) {
    const target = event.target
    if (
      (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) &&
      hiddenFields.includes(target.name)
    ) {
      setSettingsOpen(true)
      requestAnimationFrame(() => target.focus())
    }
    fields.onInvalid(event)
  }

  const title = adding ? t(($) => $.add) : (connection?.name ?? t(($) => $.edit))

  return (
    <Shell wide>
      <div className={styles.page}>
        <div className={styles.lead}>
          <BackLink to={sourcesPath} label={t(($) => $.cancel)} />
          <header className={styles.heading}>
            {connection && (
              <ConnectionMark
                name={connection.name}
                baseUrl={connection.baseUrl}
                icon={connection.icon}
              />
            )}
            <div>
              <h1>{title}</h1>
            </div>
          </header>
        </div>

        {!settings ? (
          error ? (
            <p className={styles.unavailable}>{t(($) => $.unavailable)}</p>
          ) : (
            <LoadingState label={t(($) => $.loading)} layout="block" />
          )
        ) : missing ? (
          <LoadingState label={t(($) => $.loading)} layout="block" />
        ) : (
          <div className={styles.content}>
            {connection && (
              <div className={styles.details}>
                <dl className={accountStyles.facts}>
                  <div>
                    <dt>{t(($) => $.baseUrl)}</dt>
                    <dd>{connection.baseUrl}</dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.protocol)}</dt>
                    <dd>{connection.protocol}</dd>
                  </div>
                  <div>
                    <dt>{t(($) => $.model)}</dt>
                    <dd>{connection.model}</dd>
                  </div>
                </dl>
                {connection.checkedAt !== null &&
                  connection.checkedModel !== null &&
                  connection.checkDurationMs !== null && (
                    <p className={styles.lastCheck}>
                      {t(($) => $.lastCheck, {
                        model: connection.checkedModel,
                        duration: formatNumber(connection.checkDurationMs, locale),
                        time: date(connection.checkedAt),
                      })}
                    </p>
                  )}
              </div>
            )}

            <form
              className={settingsStyles.editor}
              onSubmit={save}
              onInvalidCapture={invalid}
              onInputCapture={fields.onInput}
            >
              <FloatingField label={t(($) => $.preset)}>
                <SearchSelect
                  value={presetValue}
                  onChange={(event) => choosePreset(event.target.value)}
                >
                  {settings.presets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id === 'custom' ? t(($) => $.custom) : presetName(item, t)}
                    </option>
                  ))}
                </SearchSelect>
              </FloatingField>
              <div className={settingsStyles.fields}>
                <div className={settingsStyles.field}>
                  <FloatingField label={t(($) => $.name)}>
                    <input
                      ref={nameInput}
                      {...fields.props('name')}
                      type="text"
                      autoComplete="off"
                      value={form.name}
                      required
                      maxLength={100}
                      onChange={(event) => update('name', event.target.value)}
                    />
                  </FloatingField>
                  <FieldFeedback name="name" error={fields.fields.name} />
                </div>
                <div className={`${settingsStyles.field} ${settingsStyles.wide}`}>
                  <FloatingField label={t(($) => $.apiKey)}>
                    <input
                      {...fields.props('apiKey')}
                      type="password"
                      autoComplete="off"
                      value={form.apiKey}
                      required={needsKey}
                      maxLength={8192}
                      onChange={(event) => update('apiKey', event.target.value)}
                    />
                  </FloatingField>
                  <FieldFeedback name="apiKey" error={fields.fields.apiKey} />
                </div>
                <div className={`${settingsStyles.field} ${settingsStyles.wide}`}>
                  <FloatingField label={t(($) => $.model)}>
                    {models.length && !manual ? (
                      <SearchSelect
                        searchable
                        {...fields.props('model')}
                        value={form.model}
                        required
                        onChange={(event) => chooseModel(event.target.value)}
                      >
                        {models.map((model) => (
                          <option key={model.id} value={model.id}>
                            {modelLabel(model)}
                          </option>
                        ))}
                        <option value="__manual__">{t(($) => $.manualModel)}</option>
                      </SearchSelect>
                    ) : (
                      <input
                        {...fields.props('model')}
                        type="text"
                        autoComplete="off"
                        value={form.model}
                        required
                        maxLength={255}
                        onChange={(event) => update('model', event.target.value)}
                      />
                    )}
                  </FloatingField>
                  <FieldFeedback name="model" error={fields.fields.model} />
                  <div className={styles.modelActions}>
                    <LoadingButton
                      type="button"
                      className={settingsStyles.compact}
                      motion="rise"
                      busy={fetching}
                      busyLabel={t(($) => $.fetching)}
                      disabled={!form.baseUrl.trim() || saving}
                      onClick={() => void discover()}
                    >
                      {t(($) => $.fetchModels)}
                    </LoadingButton>
                    {!!models.length && manual && (
                      <Button
                        type="button"
                        className={settingsStyles.compact}
                        motion="rise"
                        onClick={() => setManual(false)}
                      >
                        {t(($) => $.chooseFromList)}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.disclosure} data-open={settingsOpen || undefined}>
                <button
                  type="button"
                  className={styles.disclosureToggle}
                  aria-expanded={settingsOpen}
                  aria-controls="ai-connection-settings"
                  onClick={() => setSettingsOpen((open) => !open)}
                >
                  <span>{t(($) => $.connectionSettings)}</span>
                  <svg
                    className={styles.chevron}
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="m6 9 6 6 6-6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <div
                  id="ai-connection-settings"
                  className={styles.disclosureBody}
                  inert={!settingsOpen || undefined}
                  aria-hidden={!settingsOpen || undefined}
                >
                  <div className={styles.disclosureInner}>
                    <div className={settingsStyles.fields}>
                      <div className={`${settingsStyles.field} ${settingsStyles.wide}`}>
                        <FloatingField label={t(($) => $.baseUrl)}>
                          <input
                            {...fields.props('baseUrl')}
                            type="url"
                            autoComplete="off"
                            value={form.baseUrl}
                            required
                            maxLength={2048}
                            onChange={(event) => update('baseUrl', event.target.value)}
                          />
                        </FloatingField>
                        <FieldFeedback name="baseUrl" error={fields.fields.baseUrl} />
                      </div>
                      <div className={settingsStyles.field}>
                        <FloatingField label={t(($) => $.protocol)}>
                          <SearchSelect
                            {...fields.props('protocol')}
                            value={form.protocol}
                            required
                            onChange={(event) => update('protocol', event.target.value)}
                          >
                            {protocols.map((protocol) => (
                              <option key={protocol} value={protocol}>
                                {protocol}
                              </option>
                            ))}
                          </SearchSelect>
                        </FloatingField>
                        <FieldFeedback name="protocol" error={fields.fields.protocol} />
                      </div>
                      <div className={`${settingsStyles.field} ${settingsStyles.wide}`}>
                        <FloatingField label={t(($) => $.modelCatalogUrl)}>
                          <input
                            {...fields.props('modelCatalogUrl')}
                            type="url"
                            autoComplete="off"
                            value={form.modelCatalogUrl}
                            maxLength={2048}
                            onChange={(event) => update('modelCatalogUrl', event.target.value)}
                          />
                        </FloatingField>
                        <FieldFeedback
                          name="modelCatalogUrl"
                          error={fields.fields.modelCatalogUrl}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <ul className={settingsStyles.notes}>
                <li>{t(($) => $.keyNote)}</li>
                <li>{t(($) => $.urlNote)}</li>
              </ul>
              <div className={settingsStyles.editorActions}>
                <LoadingButton
                  type="submit"
                  className={welcomeStyles.submitButton}
                  busy={saving}
                  disabled={saving}
                  busyLabel={t(($) => $.saving)}
                  onPointerEnter={setSubmitOrigin}
                  onFocus={centerSubmitOrigin}
                >
                  <SubmitContent label={t(($) => $.save)} />
                </LoadingButton>
              </div>
            </form>
          </div>
        )}
      </div>
    </Shell>
  )
}
