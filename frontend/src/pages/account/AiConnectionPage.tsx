import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { BackLink } from '@/shared/ui/BackLink'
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
import { SubmitContent, type Connection, type Settings } from './AiSettings'
import { centerSubmitOrigin, setSubmitOrigin } from './submitMotion'
import accountStyles from './AccountWorkspace.module.css'
import welcomeStyles from './OAuth.module.css'
import settingsStyles from './AiSettings.module.css'
import styles from './AiConnectionPage.module.css'

const empty = { name: '', baseUrl: '', apiKey: '', model: '' }
const editorFields = ['name', 'model', 'baseUrl', 'apiKey'] as const
const wideFields: readonly string[] = ['baseUrl', 'apiKey']
const sourcesPath = '/account#ai'
const normalized = (value: string) => value.trim().replace(/\/+$/, '')

export function AiConnectionPage() {
  const { id } = useParams()
  const adding = id === undefined
  const navigate = useNavigate()
  const { t } = useTranslation('ai')
  const locale = getLocale()
  const [settings, setSettings] = useState<Settings>()
  const [error, setError] = useState<ErrorDescription>()
  const [form, setForm] = useState(empty)
  const [presetValue, setPresetValue] = useState('custom')
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const fields = useFieldErrors(editorFields)
  const nameInput = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)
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
              normalized(preset.baseUrl) === normalized(connection.baseUrl),
          )
          setForm({
            name: connection.name,
            baseUrl: connection.baseUrl,
            model: connection.model,
            apiKey: '',
          })
          setPresetValue(matched?.id ?? 'custom')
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

  useEffect(() => () => controller.current?.abort(), [])

  const connection = settings?.connections.find((item) => item.id === id)
  const missing = ready && !adding && connection === undefined
  useEffect(() => {
    if (ready && !adding && connection === undefined) void navigate(sourcesPath, { replace: true })
  }, [adding, connection, navigate, ready])

  const needsKey = !connection || normalized(connection.baseUrl) !== normalized(form.baseUrl)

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
              onInvalidCapture={fields.onInvalid}
              onInputCapture={fields.onInput}
            >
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
              <div className={settingsStyles.fields}>
                {editorFields.map((field) => (
                  <div
                    key={field}
                    className={`${settingsStyles.field}${
                      wideFields.includes(field) ? ' ' + settingsStyles.wide : ''
                    }`}
                  >
                    <FloatingField label={t(($) => $[field])}>
                      <input
                        ref={field === 'name' ? nameInput : undefined}
                        {...fields.props(field)}
                        type={
                          field === 'apiKey' ? 'password' : field === 'baseUrl' ? 'url' : 'text'
                        }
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
                                normalized(item.baseUrl) === normalized(next),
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
