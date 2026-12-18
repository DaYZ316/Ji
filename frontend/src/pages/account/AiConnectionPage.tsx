import { type FormEvent, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { tierName } from '@/shared/account/labels'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { date } from '@/shared/lib/date'
import { useBackClick } from '@/shared/lib/backNavigation'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { announceAiChannelsRefresh } from '@/shared/jio/aiChannels'
import { ConnectionMark } from './ConnectionMark'
import { loadConnectionIcon } from './loadConnectionIcon'
import {
  type Connection,
  type ModelOption,
  type Protocol,
  type Settings,
  SubmitContent,
} from './AiSettings'
import { connectionName, normalizedBaseUrl, presetName } from './presetNames'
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
type Step = 0 | 1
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
const editorFields = ['name', 'baseUrl', 'apiKey', 'protocol', 'modelCatalogUrl', 'model'] as const
const modelLabel = (model: ModelOption) =>
  model.name && model.name !== model.id ? `${model.name} · ${model.id}` : model.id

function iconOrigin(value: string) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.origin
      : undefined
  } catch {
    return undefined
  }
}

function ConnectionSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion
      pending
      label={label}
      fallback={
        <div className={styles.workspace} aria-hidden="true">
          <div className={styles.rail}>
            <div className={styles.steps}>
              {[0, 1].map((item) => (
                <div className={styles.loadingStep} key={item}>
                  <span className={styles.loadingNumber}>
                    <Skeleton />
                  </span>
                  <div className={styles.stepCopy}>
                    <Skeleton />
                    <Skeleton />
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.summary}>
              <Skeleton />
              <div className={styles.identity}>
                <Skeleton shape="rectangle" />
                <Skeleton />
              </div>
              <Skeleton />
              <Skeleton />
            </div>
          </div>
          <div className={styles.editor}>
            <div className={styles.loadingContent}>
              <div className={styles.stageHeading}>
                <span className={styles.loadingTitle}>
                  <Skeleton />
                </span>
                <span className={styles.loadingCount}>
                  <Skeleton />
                </span>
                <p>
                  <Skeleton />
                </p>
              </div>
              <div className={styles.fields}>
                {[0, 1, 2, 3].map((item) => (
                  <div className={item > 1 ? styles.wideField : styles.field} key={item}>
                    <span className={styles.loadingField}>
                      <Skeleton shape="rectangle" />
                    </span>
                    {item > 1 && <Skeleton />}
                  </div>
                ))}
              </div>
              <span className={styles.loadingDisclosure}>
                <Skeleton shape="rectangle" />
              </span>
            </div>
            <div className={styles.footer}>
              <Skeleton />
              <div className={styles.actions}>
                <span className={styles.loadingSubmit}>
                  <Skeleton shape="rectangle" />
                </span>
              </div>
            </div>
          </div>
        </div>
      }
    />
  )
}

export function AiConnectionPage({ official = false }: { official?: boolean }) {
  const sourcesPath = official ? '/admin/ai' : '/account#ai'
  const apiPath = official ? '/api/v1/admin/ai' : '/api/v1/ai'
  const { id } = useParams()
  const adding = id === undefined
  const navigate = useNavigate()
  const handleBackClick = useBackClick()
  const workspaceReveal = useReveal<HTMLDivElement>()
  const { t } = useTranslation('ai', { lng: 'zh-CN' })
  const { t: text } = useTranslation('aiConnection')
  const { t: officialText } = useTranslation('officialAi')
  const localizedName = useEffectEvent((item: Connection, presets: Settings['presets']) =>
    connectionName(item, presets, t),
  )
  const locale = getLocale()
  const [settings, setSettings] = useState<Pick<Settings, 'connections' | 'presets' | 'plan'>>()
  const [error, setError] = useState<ErrorDescription>()
  const [form, setForm] = useState<Form>(empty)
  const [presetValue, setPresetValue] = useState('custom')
  const [models, setModels] = useState<ModelOption[]>([])
  const [discovered, setDiscovered] = useState(false)
  const [manual, setManual] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [keyVisible, setKeyVisible] = useState(false)
  const [step, setStep] = useState<Step>(0)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [previewIcon, setPreviewIcon] = useState<{ origin: string; icon: string | null }>()
  const iconCache = useRef(new Map<string, string | null>())
  const fields = useFieldErrors(editorFields)
  const editor = useRef<HTMLFormElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const modelHeading = useRef<HTMLHeadingElement>(null)
  const modelInput = useRef<HTMLInputElement>(null)
  const invalidTarget = useRef<HTMLInputElement | HTMLSelectElement | null>(null)
  const controller = useRef<AbortController | null>(null)
  const preview = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  const focusFrame = useRef(0)
  const pending = useRef(false)
  useErrorNotification('ai-connection', error)

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    requestJson<Pick<Settings, 'connections' | 'presets' | 'plan'>>(apiPath + '/settings', {
      signal: abort.signal,
    })
      .then(async (data) => {
        if (abort.signal.aborted) return
        const connection = id ? data.connections.find((item) => item.id === id) : undefined
        if (official && connection) {
          let icon = connection.icon
          if (!icon) {
            const result = await requestJson<{ icon: string | null }>(
              apiPath + '/connections/' + connection.id + '/icon',
              { method: 'POST', signal: abort.signal },
            ).catch(() => ({ icon: null }))
            icon = result.icon
          }
          const decoded = await loadConnectionIcon(icon)
          if (abort.signal.aborted) return
          connection.icon = decoded
          const origin = iconOrigin(connection.baseUrl)
          if (origin) {
            iconCache.current.set(origin, decoded)
            setPreviewIcon({ origin, icon: decoded })
          }
        }
        if (abort.signal.aborted) return
        setSettings(data)
        if (connection) {
          const matched = data.presets.find(
            (preset) =>
              preset.id !== 'custom' &&
              preset.provider === connection.provider &&
              preset.protocol === connection.protocol &&
              normalizedBaseUrl(preset.baseUrl) === normalizedBaseUrl(connection.baseUrl),
          )
          setForm({
            provider: connection.provider,
            name: localizedName(connection, data.presets),
            baseUrl: connection.baseUrl,
            model: connection.model,
            apiKey: '',
            protocol: connection.protocol,
            modelCatalogUrl: connection.modelCatalogUrl ?? '',
          })
          setPresetValue(matched?.id ?? 'custom')
        }
        setReady(true)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => abort.abort()
  }, [id, apiPath, official])

  useEffect(() => {
    if (!ready || invalidTarget.current) return
    const frame = requestAnimationFrame(() => {
      if (step === 0) nameInput.current?.focus({ preventScroll: true })
      else modelHeading.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, step])

  useEffect(
    () => () => {
      controller.current?.abort()
      preview.current?.abort()
      cancelAnimationFrame(focusFrame.current)
      sequence.current++
    },
    [],
  )

  const connection = settings?.connections.find((item) => item.id === id)
  const missing = ready && !adding && connection === undefined
  useEffect(() => {
    if (missing) void navigate(sourcesPath, { replace: true })
  }, [missing, navigate, sourcesPath])

  const addressChanged =
    !!connection && normalizedBaseUrl(connection.baseUrl) !== normalizedBaseUrl(form.baseUrl)
  const needsKey = !connection?.keySaved || addressChanged
  const busy = saving || fetching
  const keyState = form.apiKey.trim()
    ? text(($) => $.newKey)
    : needsKey
      ? text(($) => $.requiredKey)
      : text(($) => $.savedKey)
  const draftName = form.name.trim()
  const draftUrl = form.baseUrl.trim()
  const draftModel = form.model.trim()
  const hasDraftKey = !!form.apiKey.trim() || !needsKey
  const hasDraftFacts = !!draftUrl || !!draftModel || hasDraftKey
  const draftOrigin = iconOrigin(draftUrl)

  useEffect(() => {
    if (!official || !draftOrigin) return
    const abort = new AbortController()
    const origin = draftOrigin
    const timer = setTimeout(() => {
      if (iconCache.current.has(origin)) {
        setPreviewIcon({ origin, icon: iconCache.current.get(origin) ?? null })
        return
      }
      requestJson<{ icon: string | null }>('/api/v1/admin/ai/icons/preview', {
        method: 'POST',
        body: JSON.stringify({ baseUrl: origin }),
        signal: abort.signal,
      })
        .then(async (result) => {
          const icon = await loadConnectionIcon(result.icon)
          if (abort.signal.aborted) return
          iconCache.current.set(origin, icon)
          setPreviewIcon({ origin, icon })
        })
        .catch(() => {
          // 图标失败保留名称首字母，不影响表单、密钥或模型配置。
          if (!abort.signal.aborted) iconCache.current.set(origin, null)
        })
    }, 450)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [official, draftOrigin])

  function stopPreview() {
    sequence.current++
    preview.current?.abort()
    preview.current = null
    setFetching(false)
    setModels([])
    setDiscovered(false)
    setManual(false)
  }

  function choosePreset(value: string) {
    if (value === presetValue) return
    const preset = settings?.presets.find((item) => item.id === value)
    if (!preset) return
    const previous = settings?.presets.find((item) => item.id === presetValue)
    setPresetValue(value)
    fields.clear()
    stopPreview()
    setKeyVisible(false)
    if (preset.id === 'custom') {
      setForm((old) => ({ ...old, provider: 'custom' }))
      setSettingsOpen(true)
      return
    }
    setForm((old) => ({
      provider: preset.provider,
      name:
        !old.name.trim() || (previous && old.name === presetName(previous, t))
          ? presetName(preset, t)
          : old.name,
      baseUrl: preset.baseUrl,
      apiKey:
        normalizedBaseUrl(old.baseUrl) === normalizedBaseUrl(preset.baseUrl) ? old.apiKey : '',
      model: '',
      protocol: preset.protocol,
      modelCatalogUrl: preset.modelCatalogUrl ?? '',
    }))
  }

  function update(field: keyof Form, value: string) {
    setForm((old) => ({ ...old, [field]: value }))
    if (['baseUrl', 'apiKey', 'protocol', 'modelCatalogUrl'].includes(field)) stopPreview()
  }

  function chooseModel(value: string) {
    const selected = models.find((item) => item.id === value)
    if (!selected) return
    setForm((old) => ({
      ...old,
      model: selected.id,
      protocol: selected.protocol ?? old.protocol,
      baseUrl: selected.baseUrl ?? old.baseUrl,
    }))
  }

  // 展开报错字段所在步骤，保留当前焦点；收起的字段仍参与完整表单校验
  function revealField(target: HTMLInputElement | HTMLSelectElement) {
    invalidTarget.current = target
    setStep(target.name === 'model' ? 1 : 0)
    if (target.name === 'protocol' || target.name === 'modelCatalogUrl') setSettingsOpen(true)
    cancelAnimationFrame(focusFrame.current)
  }

  function validate(connectionOnly = false) {
    const controls = editor.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      'input[name], select[name]',
    )
    const invalid = Array.from(controls ?? []).find(
      (control) => (!connectionOnly || control.name !== 'model') && !control.validity.valid,
    )
    if (!invalid) return true
    invalid.reportValidity()
    revealField(invalid)
    return false
  }

  function changeStep(next: Step) {
    if (busy || next === step) return
    if (next === 1 && !validate(true)) return
    invalidTarget.current = null
    cancelAnimationFrame(focusFrame.current)
    setKeyVisible(false)
    setStep(next)
  }

  async function discover() {
    if (busy || pending.current || preview.current || !validate(true)) return
    const current = ++sequence.current
    const abort = new AbortController()
    preview.current = abort
    setFetching(true)
    setError(undefined)
    try {
      const result = await requestJson<{
        models: ModelOption[]
        baseUrl: string
        modelCatalogUrl: string
      }>(apiPath + '/models/preview', {
        method: 'POST',
        body: JSON.stringify({
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          protocol: form.protocol,
          modelCatalogUrl: form.modelCatalogUrl || null,
          connectionId:
            connection && normalizedBaseUrl(connection.baseUrl) === normalizedBaseUrl(form.baseUrl)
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
      setDiscovered(true)
      setManual(
        !result.models.length ||
          (!!form.model && !result.models.some((item) => item.id === form.model)),
      )
      fields.clear('model')
    } catch (failure) {
      if (abort.signal.aborted || current !== sequence.current) return
      setError(describeError(failure))
      setManual(true)
    } finally {
      if (current === sequence.current) {
        preview.current = null
        setFetching(false)
      }
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (busy || pending.current || missing) return
    if (step === 0) {
      changeStep(1)
      return
    }
    if (!validate()) return
    pending.current = true
    setSaving(true)
    setKeyVisible(false)
    setError(undefined)
    const abort = new AbortController()
    controller.current = abort
    requestJson<Connection>(apiPath + '/connections' + (id ? '/' + id : ''), {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(form),
      signal: abort.signal,
      timeoutMs: 30000,
    })
      .then(() => {
        if (!abort.signal.aborted) {
          announceAiChannelsRefresh()
          announceAiPlanRefresh()
          void navigate(sourcesPath)
        }
      })
      .catch((failure: unknown) => {
        if (abort.signal.aborted) return
        pending.current = false
        setSaving(false)
        setError(fields.accept(failure))
        focusFrame.current = requestAnimationFrame(() => {
          const target = editor.current?.querySelector<HTMLInputElement | HTMLSelectElement>(
            'input[aria-invalid="true"], select[aria-invalid="true"]',
          )
          if (target) revealField(target)
        })
      })
  }

  const steps = [
    { title: text(($) => $.connectionStep), help: text(($) => $.connectionHelp) },
    { title: text(($) => $.modelStep), help: text(($) => $.modelHelp) },
  ]
  const outsideList = !!form.model && !models.some((item) => item.id === form.model)

  return (
    <Shell wide contentLang="zh-CN" hideMobileNavigation disablePullToRefresh>
      <div className={styles.page}>
        <PageHeader
          back={
            <BackLink
              to={sourcesPath}
              label={official ? officialText(($) => $.title) : t(($) => $.title)}
            />
          }
          title={
            official
              ? adding
                ? officialText(($) => $.addTitle)
                : officialText(($) => $.editTitle)
              : adding
                ? text(($) => $.addTitle)
                : text(($) => $.editTitle)
          }
          description={official ? officialText(($) => $.editorIntro) : text(($) => $.intro)}
        />

        {!settings || !ready ? (
          error ? (
            <p className={styles.hint}>{t(($) => $.unavailable)}</p>
          ) : (
            <ConnectionSkeleton label={t(($) => $.loading)} />
          )
        ) : !official && settings.plan && !settings.plan.byokEnabled ? (
          <section className={styles.gate} aria-labelledby="ai-connection-gate-title">
            <div className={styles.gateTop}>
              <div className={styles.gateIdentity}>
                <span className={styles.gateIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="8.5" cy="14.5" r="4" />
                    <circle className={styles.gateIconAccent} cx="8.5" cy="14.5" r="1.4" />
                    <path d="M11.4 11.6 19.5 3.5M16.5 6.5l2.5 2.5M14 9l2 2" />
                  </svg>
                </span>
                <span className={styles.gateBadge}>{text(($) => $.gate.badge)}</span>
              </div>
              {settings.plan.tier && (
                <span className={styles.gateCurrent}>
                  {text(($) => $.gate.current, { tier: tierName(settings.plan.tier) })}
                </span>
              )}
            </div>

            <div className={styles.gateIntro}>
              <h2 id="ai-connection-gate-title">{text(($) => $.gate.title)}</h2>
              <p>
                {settings.plan.tier && (settings.plan.officialEnabled || settings.plan.aiEnabled)
                  ? text(($) => $.gate.officialDescription, { tier: tierName(settings.plan.tier) })
                  : text(($) => $.gate.fallbackDescription)}
              </p>
            </div>

            <ol className={styles.gatePlans} aria-label={text(($) => $.gate.plansAria)}>
              <li className={styles.gatePlan}>
                <div className={styles.gatePlanHead}>
                  <div className={styles.gatePlanTitle}>
                    <span className={styles.gatePlanIndex} aria-hidden="true">
                      01
                    </span>
                    <h3>{text(($) => $.gate.plus.name)}</h3>
                  </div>
                  <div className={styles.gatePlanPricing}>
                    <strong className={styles.gatePlanPrice}>
                      {text(($) => $.gate.plus.price)}
                    </strong>
                    <span className={styles.gatePlanCycle}>{text(($) => $.gate.plus.cycle)}</span>
                  </div>
                </div>
                <p>{text(($) => $.gate.plus.summary)}</p>
              </li>
              <li className={styles.gatePlan}>
                <div className={styles.gatePlanHead}>
                  <div className={styles.gatePlanTitle}>
                    <span className={styles.gatePlanIndex} aria-hidden="true">
                      02
                    </span>
                    <h3>{text(($) => $.gate.direct.name)}</h3>
                  </div>
                  <div className={styles.gatePlanPricing}>
                    <strong className={styles.gatePlanPrice}>
                      {text(($) => $.gate.direct.price)}
                    </strong>
                    <span className={styles.gatePlanCycle}>{text(($) => $.gate.direct.cycle)}</span>
                  </div>
                </div>
                <p>{text(($) => $.gate.direct.summary)}</p>
              </li>
            </ol>

            <footer className={styles.gateFooter}>
              <p className={styles.gateNote}>
                {settings.plan.officialEnabled || settings.plan.aiEnabled
                  ? text(($) => $.gate.officialNote)
                  : text(($) => $.gate.fallbackNote)}
              </p>
              <div className={styles.gateActions}>
                <ButtonLink to="/membership" width="auto">
                  <ArrowButtonContent direction="right" label={text(($) => $.viewPlans)} />
                </ButtonLink>
              </div>
            </footer>
          </section>
        ) : missing ? (
          <LoadingState label={t(($) => $.loading)} layout="block" />
        ) : (
          <div ref={workspaceReveal} className={styles.workspace}>
            <aside className={styles.rail}>
              <nav className={styles.steps} aria-label={text(($) => $.steps)}>
                {steps.map((item, index) => (
                  <Button
                    key={item.title}
                    className={styles.stepButton}
                    width="full"
                    aria-current={step === index ? 'step' : undefined}
                    disabled={busy}
                    onClick={() => changeStep(index === 0 ? 0 : 1)}
                  >
                    <span className={styles.stepNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className={styles.stepCopy}>
                      <span>{item.title}</span>
                      <small>{item.help}</small>
                    </span>
                  </Button>
                ))}
              </nav>
              {(draftName || hasDraftFacts) && (
                <section className={styles.summary} aria-labelledby="connection-draft-title">
                  <h2 id="connection-draft-title">{text(($) => $.draft)}</h2>
                  {draftName && (
                    <div className={styles.identity}>
                      <ConnectionMark
                        name={draftName}
                        baseUrl={draftUrl}
                        icon={
                          (connection && !addressChanged ? connection.icon : null) ??
                          (previewIcon?.origin === draftOrigin ? previewIcon?.icon : null)
                        }
                      />
                      <strong>{draftName}</strong>
                    </div>
                  )}
                  {hasDraftFacts && (
                    <dl className={styles.facts}>
                      {draftUrl && (
                        <>
                          <div>
                            <dt>{t(($) => $.baseUrl)}</dt>
                            <dd className={styles.endpointValue}>{draftUrl}</dd>
                          </div>
                          <div>
                            <dt>{t(($) => $.protocol)}</dt>
                            <dd>{text(($) => $.protocols[form.protocol])}</dd>
                          </div>
                        </>
                      )}
                      {draftModel && (
                        <div>
                          <dt>{t(($) => $.model)}</dt>
                          <dd className={styles.modelValue}>{draftModel}</dd>
                        </div>
                      )}
                      {(draftUrl || hasDraftKey) && (
                        <div>
                          <dt>{t(($) => $.apiKey)}</dt>
                          <dd>{keyState}</dd>
                        </div>
                      )}
                      {connection?.visionCheckedAt != null && (
                        <div>
                          <dt>{text(($) => $.visionLabel)}</dt>
                          <dd>
                            {connection.visionSupported
                              ? t(($) => $.visionSupported)
                              : t(($) => $.textOnly)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                  {connection?.checkedAt != null &&
                    connection.checkedModel != null &&
                    connection.checkDurationMs != null && (
                      <div className={styles.lastCheck}>
                        <h3>{text(($) => $.lastSavedCheck)}</h3>
                        <p>
                          {t(($) => $.lastCheck, {
                            model: connection.checkedModel,
                            duration: formatNumber(connection.checkDurationMs, locale),
                            time: date(connection.checkedAt),
                          })}
                        </p>
                      </div>
                    )}
                </section>
              )}
            </aside>

            <form
              ref={editor}
              className={styles.editor}
              noValidate
              onSubmit={save}
              onInvalidCapture={fields.onInvalid}
              onInputCapture={fields.onInput}
            >
              <fieldset
                className={styles.formBody}
                disabled={saving}
                aria-label={steps[step].title}
              >
                <div
                  className={styles.stage}
                  data-active={step === 0 || undefined}
                  inert={step !== 0 || undefined}
                  aria-hidden={step !== 0 || undefined}
                >
                  <div className={styles.stageClip}>
                    <section
                      className={styles.stageContent}
                      aria-labelledby="connection-step-title"
                    >
                      <header className={styles.stageHeading}>
                        <span className={styles.stageCount} aria-hidden="true">
                          <span className={styles.stageCurrent}>1</span> / 2
                        </span>
                        <h2 id="connection-step-title">{text(($) => $.connectionStep)}</h2>
                        <p>{text(($) => $.connectionHelp)}</p>
                      </header>
                      <div className={styles.fields}>
                        <FloatingField label={t(($) => $.preset)}>
                          <SearchSelect
                            searchable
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
                        <div className={styles.field}>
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
                        <div className={styles.wideField}>
                          <FloatingField label={t(($) => $.baseUrl)}>
                            <input
                              {...fields.props('baseUrl')}
                              placeholder={text(($) => $.addressHelp)}
                              type="url"
                              autoComplete="off"
                              spellCheck={false}
                              value={form.baseUrl}
                              required
                              maxLength={2048}
                              onChange={(event) => update('baseUrl', event.target.value)}
                            />
                          </FloatingField>
                          <FieldFeedback name="baseUrl" error={fields.fields.baseUrl} />
                        </div>
                        <div className={styles.wideField}>
                          <div className={styles.keyField}>
                            <FloatingField label={t(($) => $.apiKey)}>
                              <input
                                {...fields.props('apiKey')}
                                placeholder={
                                  addressChanged
                                    ? text(($) => $.keyAddressChanged)
                                    : needsKey
                                      ? text(($) => $.keyRequired)
                                      : text(($) => $.keyKeep)
                                }
                                type={keyVisible ? 'text' : 'password'}
                                autoComplete="off"
                                spellCheck={false}
                                autoCapitalize="none"
                                value={form.apiKey}
                                required={needsKey}
                                maxLength={8192}
                                onChange={(event) => update('apiKey', event.target.value)}
                              />
                            </FloatingField>
                            <span className={styles.keyAction}>
                              <Button
                                className={styles.keyToggle}
                                variant="ghost"
                                width="compact"
                                aria-label={
                                  keyVisible ? text(($) => $.hideKey) : text(($) => $.showKey)
                                }
                                aria-pressed={keyVisible}
                                onClick={() => setKeyVisible((visible) => !visible)}
                              >
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                                  <circle cx="12" cy="12" r="3" />
                                  <path
                                    className={styles.eyeSlash}
                                    data-visible={keyVisible || undefined}
                                    d="m4 4 16 16"
                                  />
                                </svg>
                              </Button>
                            </span>
                          </div>
                          <FieldFeedback name="apiKey" error={fields.fields.apiKey} />
                        </div>
                      </div>
                      <div className={styles.disclosure} data-open={settingsOpen || undefined}>
                        <button
                          type="button"
                          className={disclosureStyles.trigger}
                          aria-expanded={settingsOpen}
                          aria-controls="ai-connection-settings"
                          onClick={() => setSettingsOpen((open) => !open)}
                        >
                          <DisclosureLabel>{text(($) => $.advanced)}</DisclosureLabel>
                        </button>
                        <div
                          id="ai-connection-settings"
                          className={styles.disclosureBody}
                          inert={!settingsOpen || undefined}
                          aria-hidden={!settingsOpen || undefined}
                        >
                          <div className={styles.stageClip}>
                            <div className={styles.advancedFields}>
                              <div className={styles.field}>
                                <FloatingField label={t(($) => $.protocol)}>
                                  <SearchSelect
                                    {...fields.props('protocol')}
                                    value={form.protocol}
                                    required
                                    onChange={(event) => update('protocol', event.target.value)}
                                  >
                                    {protocols.map((protocol) => (
                                      <option key={protocol} value={protocol}>
                                        {text(($) => $.protocols[protocol])}
                                      </option>
                                    ))}
                                  </SearchSelect>
                                </FloatingField>
                                <FieldFeedback name="protocol" error={fields.fields.protocol} />
                              </div>
                              <div className={styles.field}>
                                <FloatingField label={t(($) => $.modelCatalogUrl)}>
                                  <input
                                    {...fields.props('modelCatalogUrl')}
                                    placeholder={text(($) => $.catalogHelp)}
                                    type="url"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={form.modelCatalogUrl}
                                    maxLength={2048}
                                    onChange={(event) =>
                                      update('modelCatalogUrl', event.target.value)
                                    }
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
                    </section>
                  </div>
                </div>

                <div
                  className={styles.stage}
                  data-active={step === 1 || undefined}
                  inert={step !== 1 || undefined}
                  aria-hidden={step !== 1 || undefined}
                >
                  <div className={styles.stageClip}>
                    <section className={styles.stageContent} aria-labelledby="model-step-title">
                      <header className={styles.stageHeading}>
                        <span className={styles.stageCount} aria-hidden="true">
                          <span className={styles.stageCurrent}>2</span> / 2
                        </span>
                        <h2 ref={modelHeading} tabIndex={-1} id="model-step-title">
                          {text(($) => $.modelStep)}
                        </h2>
                        <p>{text(($) => $.modelHelp)}</p>
                      </header>
                      <div className={styles.connectionContext}>
                        <strong>{form.name}</strong>
                        <span>{form.baseUrl}</span>
                        <span>{text(($) => $.protocols[form.protocol])}</span>
                      </div>
                      <p className={styles.hint}>{text(($) => $.fetchHelp)}</p>
                      <p className={styles.hint}>{text(($) => $.fetchNote)}</p>
                      <div className={styles.modelStatus} role="status">
                        {discovered &&
                          (models.length
                            ? text(($) => $.found, { count: models.length })
                            : text(($) => $.emptyModels))}
                      </div>
                      <div className={styles.modelEditor}>
                        <fieldset className={styles.modelModesFieldset} disabled={busy}>
                          <div className={styles.modelModes}>
                            <SegmentedControl
                              label={text(($) => $.modelModes)}
                              value={manual ? 'manual' : 'list'}
                              options={[
                                { value: 'list', label: text(($) => $.listMode) },
                                { value: 'manual', label: text(($) => $.manualMode) },
                              ]}
                              onChange={(nextMode) => {
                                if (busy) return
                                fields.clear('model')
                                const nextManual = nextMode === 'manual'
                                setManual(nextManual)
                                if (nextManual) {
                                  focusFrame.current = requestAnimationFrame(() =>
                                    modelInput.current?.focus(),
                                  )
                                }
                              }}
                              variant="option"
                            />
                          </div>
                        </fieldset>
                        <div className={styles.field}>
                          <FloatingField label={t(($) => $.model)}>
                            {!manual ? (
                              <SearchSelect
                                searchable
                                searchPlaceholder={text(($) => $.modelRouting, {
                                  protocol: text(($) => $.protocols[form.protocol]),
                                })}
                                {...fields.props('model')}
                                value={form.model}
                                required
                                disabled={saving}
                                loading={fetching}
                                loadingLabel={t(($) => $.fetching)}
                                onOpen={() => {
                                  if (!discovered) void discover()
                                }}
                                onChange={(event) => chooseModel(event.target.value)}
                              >
                                <option value="" disabled />
                                {form.model && outsideList && (
                                  <option value={form.model} disabled>
                                    {form.model}
                                  </option>
                                )}
                                {models.map((model) => (
                                  <option key={model.id} value={model.id}>
                                    {modelLabel(model)}
                                  </option>
                                ))}
                              </SearchSelect>
                            ) : (
                              <input
                                ref={modelInput}
                                placeholder={
                                  manual
                                    ? discovered && models.length && outsideList
                                      ? text(($) => $.selectedOutsideList)
                                      : text(($) => $.modelHelpText)
                                    : text(($) => $.modelRouting, {
                                        protocol: text(($) => $.protocols[form.protocol]),
                                      })
                                }
                                {...fields.props('model')}
                                type="text"
                                autoComplete="off"
                                spellCheck={false}
                                autoCapitalize="none"
                                value={form.model}
                                required
                                maxLength={255}
                                disabled={busy}
                                onChange={(event) => update('model', event.target.value)}
                              />
                            )}
                          </FloatingField>
                          <FieldFeedback name="model" error={fields.fields.model} />
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </fieldset>
              <footer className={styles.footer}>
                <p className={styles.hint}>
                  {official ? officialText(($) => $.saveNote) : text(($) => $.saveNote)}
                </p>
                <div className={styles.actions}>
                  {step === 1 && (
                    <Button
                      variant="secondary"
                      motion="rise"
                      disabled={busy}
                      onClick={() => changeStep(0)}
                    >
                      {text(($) => $.previous)}
                    </Button>
                  )}
                  <ButtonLink
                    className={styles.mobileCancel}
                    variant="secondary"
                    to={sourcesPath}
                    onClick={handleBackClick}
                    data-navigate-back=""
                  >
                    {t(($) => $.cancel)}
                  </ButtonLink>
                  <LoadingButton
                    type="submit"
                    width="auto"
                    busy={saving}
                    disabled={busy}
                    busyLabel={t(($) => $.saving)}
                  >
                    <SubmitContent
                      label={
                        step === 0
                          ? text(($) => $.next)
                          : adding
                            ? text(($) => $.saveAdd)
                            : text(($) => $.saveEdit)
                      }
                    />
                  </LoadingButton>
                </div>
              </footer>
            </form>
          </div>
        )}
      </div>
    </Shell>
  )
}
