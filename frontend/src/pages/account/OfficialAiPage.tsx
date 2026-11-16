import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { Shell } from '@/shared/layout/Shell'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import type { Connection, Settings } from './AiSettings'
import styles from './OfficialAiPage.module.css'

type OfficialSettings = Pick<Settings, 'builtin' | 'connections' | 'presets'> & {
  configured: boolean
  activeChannelId: string | null
}
type Check = { model: string; durationMs: number; checkedAt: string }
const endpoint = '/api/v1/admin/ai'

export function OfficialAiPage() {
  const { t } = useTranslation('officialAi')
  const { t: aiText } = useTranslation('aiConnection')
  const [settings, setSettings] = useState<OfficialSettings>()
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const [checkResult, setCheckResult] = useState<string>()
  const controller = useRef<AbortController | null>(null)
  const pending = useRef(false)
  const reveal = useReveal<HTMLDivElement>()
  useErrorNotification('official-ai', error)

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    requestJson<OfficialSettings>(endpoint + '/settings', { signal: abort.signal })
      .then((data) => {
        if (!abort.signal.aborted) setSettings(data)
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) setError(describeError(failure))
      })
    return () => controller.current?.abort()
  }, [])

  async function act(path: string, method: string, body?: unknown) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(undefined)
    setCheckResult(undefined)
    const abort = new AbortController()
    controller.current = abort
    try {
      const result = await requestJson<Check | undefined>(endpoint + path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
        timeoutMs: 130000,
      })
      if (abort.signal.aborted) return
      if (result)
        setCheckResult(
          t(($) => $.checkSuccess, { model: result.model, duration: result.durationMs }),
        )
      const data = await requestJson<OfficialSettings>(endpoint + '/settings', {
        signal: abort.signal,
      })
      if (!abort.signal.aborted) {
        setSettings(data)
        setDeleting(undefined)
      }
    } catch (failure) {
      if (!abort.signal.aborted) setError(describeError(failure))
    } finally {
      pending.current = false
      if (!abort.signal.aborted) setBusy(false)
    }
  }

  const active = settings?.connections.find((item) => item.id === settings.activeChannelId)
  function row(item: Connection) {
    const selected = item.id === settings?.activeChannelId
    return (
      <article key={item.id} className={styles.channel} data-active={selected || undefined}>
        <div className={styles.channelHeading}>
          <div>
            <p className={styles.status}>{selected ? t(($) => $.active) : t(($) => $.standby)}</p>
            <h2>{item.name}</h2>
          </div>
          <p className={styles.hint}>
            {item.checkedAt && item.checkDurationMs !== null
              ? t(($) => $.checked, { duration: item.checkDurationMs })
              : t(($) => $.unchecked)}
          </p>
        </div>
        <p className={styles.address}>{item.baseUrl}</p>
        <dl className={styles.facts}>
          <div>
            <dt>{t(($) => $.model)}</dt>
            <dd>{item.model}</dd>
          </div>
          <div>
            <dt>{t(($) => $.protocol)}</dt>
            <dd>{aiText(($) => $.protocols[item.protocol])}</dd>
          </div>
        </dl>
        <div className={styles.actions}>
          {!selected && (
            <Button
              disabled={busy}
              onClick={() => void act('/selection', 'PUT', { channelId: item.id })}
            >
              {t(($) => $.activate)}
            </Button>
          )}
          <Button
            disabled={busy}
            onClick={() => void act('/connections/' + item.id + '/checks', 'POST')}
          >
            {t(($) => $.check)}
          </Button>
          {!busy && (
            <ButtonLink to={'/admin/ai/connections/' + item.id}>{t(($) => $.edit)}</ButtonLink>
          )}
          {!selected && (
            <Button disabled={busy} onClick={() => setDeleting(item.id)}>
              {t(($) => $.remove)}
            </Button>
          )}
        </div>
        {deleting === item.id && (
          <div className={styles.confirm}>
            <p>{t(($) => $.removeHint)}</p>
            <Button disabled={busy} onClick={() => void act('/connections/' + item.id, 'DELETE')}>
              {t(($) => $.confirmRemove)}
            </Button>
            <Button disabled={busy} onClick={() => setDeleting(undefined)}>
              {t(($) => $.cancel)}
            </Button>
          </div>
        )}
      </article>
    )
  }

  return (
    <Shell wide contentLang="zh-CN">
      <AdminNavigation />
      <div ref={reveal} className={styles.page}>
        <header className={styles.heading}>
          <div>
            <h1>{t(($) => $.title)}</h1>
            <p className={styles.hint}>{t(($) => $.intro)}</p>
          </div>
          {!busy && <ButtonLink to="/admin/ai/connections/new">{t(($) => $.addTitle)}</ButtonLink>}
        </header>
        {!settings ? (
          error ? (
            <p className={styles.hint}>{t(($) => $.unavailable)}</p>
          ) : (
            <LoadingState label={t(($) => $.loading)} layout="block" />
          )
        ) : (
          <>
            <section className={styles.current} aria-busy={busy}>
              <p className={styles.status}>{t(($) => $.current)}</p>
              <h2>
                {active?.name ??
                  (settings.builtin.enabled ? t(($) => $.environment) : t(($) => $.disabled))}
              </h2>
              <p className={styles.hint}>
                {settings.builtin.enabled ? settings.builtin.model : t(($) => $.disabledHint)}
              </p>
              {!settings.configured && <p className={styles.hint}>{t(($) => $.environmentHint)}</p>}
              {settings.builtin.enabled && (
                <Button
                  disabled={busy}
                  onClick={() => void act('/selection', 'PUT', { channelId: null })}
                >
                  {t(($) => $.disable)}
                </Button>
              )}
            </section>
            <p className={styles.hint} role="status" aria-live="polite">
              {busy ? t(($) => $.loading) : checkResult}
            </p>
            {settings.connections.length ? (
              settings.connections.map(row)
            ) : (
              <p className={styles.hint}>{t(($) => $.empty)}</p>
            )}
          </>
        )}
      </div>
    </Shell>
  )
}
