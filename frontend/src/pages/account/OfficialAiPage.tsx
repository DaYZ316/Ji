import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { Shell } from '@/shared/layout/Shell'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import type { Connection, Settings } from './AiSettings'
import { AiSourceIcon } from './AiSourceIcon'
import { ConnectionMark } from './ConnectionMark'
import { OfficialChannelQuota } from './OfficialChannelQuota'
import { useOfficialQuotas } from './useOfficialQuotas'
import shared from './AiSettings.module.css'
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
  const navigate = useNavigate()
  const [settings, setSettings] = useState<OfficialSettings>()
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const [checkResult, setCheckResult] = useState<string>()
  const controller = useRef<AbortController | null>(null)
  const pending = useRef(false)
  const reveal = useReveal<HTMLDivElement>()
  const active = settings?.connections.find((item) => item.id === settings.activeChannelId)
  const quotas = useOfficialQuotas(active)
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

  function row(item: Connection) {
    const selected = item.id === settings?.activeChannelId
    return (
      <li key={item.id} className={shared.entry}>
        <div className={shared.source} data-active={selected || undefined}>
          <ConnectionMark name={item.name} baseUrl={item.baseUrl} icon={item.icon} />
          <div className={shared.details}>
            <div className={shared.identity}>
              <span className={shared.name} title={item.name}>
                {item.name}
              </span>
              <span className={shared.tag}>
                <span className={shared.modelName} title={item.model}>
                  {item.model}
                </span>
              </span>
            </div>
            <span className={shared.url} title={item.baseUrl}>
              {item.baseUrl}
            </span>
            <div className={shared.meta}>
              <span className={shared.tag}>{aiText(($) => $.protocols[item.protocol])}</span>
              <span className={shared.tag}>
                {item.checkedAt && item.checkDurationMs !== null
                  ? t(($) => $.checked, { duration: item.checkDurationMs })
                  : t(($) => $.unchecked)}
              </span>
            </div>
          </div>
          <div className={shared.actionStage} data-confirming={deleting === item.id || undefined}>
            <div
              className={shared.actions}
              aria-hidden={deleting === item.id || undefined}
              inert={deleting === item.id || undefined}
            >
              {selected ? (
                <span className={shared.currentTag}>{t(($) => $.active)}</span>
              ) : (
                <Tooltip content={t(($) => $.activate)}>
                  <Button
                    className={shared.iconAction}
                    disabled={busy}
                    aria-label={`${t(($) => $.activate)}：${item.name}`}
                    onClick={() => void act('/selection', 'PUT', { channelId: item.id })}
                  >
                    <AiSourceIcon action="use" />
                  </Button>
                </Tooltip>
              )}
              <Tooltip content={t(($) => $.check)}>
                <Button
                  className={shared.iconAction}
                  disabled={busy}
                  aria-label={`${t(($) => $.check)}：${item.name}`}
                  onClick={() => void act('/connections/' + item.id + '/checks', 'POST')}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path className={shared.iconAccent} d="M5.5 12h3l2-4 3 8 2-4h3" />
                  </svg>
                </Button>
              </Tooltip>
              <Tooltip content={t(($) => $.edit)}>
                <EditIconButton
                  disabled={busy}
                  aria-label={`${t(($) => $.edit)}：${item.name}`}
                  onClick={() => void navigate('/admin/ai/connections/' + item.id)}
                />
              </Tooltip>
              {!selected && (
                <Tooltip content={t(($) => $.remove)}>
                  <Button
                    className={`${shared.iconAction} ${shared.deleteAction}`}
                    disabled={busy}
                    aria-label={`${t(($) => $.remove)}：${item.name}`}
                    onClick={() => setDeleting(item.id)}
                  >
                    <AiSourceIcon action="delete" />
                  </Button>
                </Tooltip>
              )}
            </div>
            <div
              className={`${shared.actions} ${shared.confirmActions}`}
              role="group"
              aria-label={item.name}
              aria-hidden={deleting !== item.id || undefined}
              inert={deleting !== item.id || undefined}
            >
              <span className={shared.confirmText}>{t(($) => $.removeHint)}</span>
              <Button
                className={`${shared.compact} ${shared.danger}`}
                motion="rise"
                disabled={busy}
                onClick={() => void act('/connections/' + item.id, 'DELETE')}
              >
                {t(($) => $.confirmRemove)}
              </Button>
              <Button
                className={shared.compact}
                motion="rise"
                disabled={busy}
                onClick={() => setDeleting(undefined)}
              >
                {t(($) => $.cancel)}
              </Button>
            </div>
          </div>
        </div>
      </li>
    )
  }

  return (
    <Shell wide contentLang="zh-CN">
      <AdminNavigation />
      <div ref={reveal} className={`${shared.section} ${styles.page}`}>
        <header className={styles.heading}>
          <div>
            <h1>{t(($) => $.title)}</h1>
            <p>{t(($) => $.intro)}</p>
          </div>
          <Button
            motion="sweep"
            disabled={busy}
            onClick={() => void navigate('/admin/ai/connections/new')}
          >
            {t(($) => $.addTitle)}
            <AddIcon />
          </Button>
        </header>
        {!settings ? (
          error ? (
            <p className={styles.hint}>{t(($) => $.unavailable)}</p>
          ) : (
            <LoadingState label={t(($) => $.loading)} layout="block" />
          )
        ) : (
          <>
            <p className={styles.hint} role="status" aria-live="polite">
              {busy ? t(($) => $.loading) : checkResult}
            </p>
            <div className={styles.channelLayout}>
              <section className={shared.group}>
                <h3 className={shared.legend}>{t(($) => $.channels)}</h3>
                {settings.connections.length ? (
                  <ul className={shared.list}>{settings.connections.map(row)}</ul>
                ) : (
                  <p className={shared.empty}>{t(($) => $.empty)}</p>
                )}
              </section>
              <aside className={`${shared.group} ${styles.quotaSidebar}`} aria-busy={busy}>
                <h3 className={shared.legend}>{t(($) => $.current)}</h3>
                <div className={styles.current}>
                  <ConnectionMark
                    name={active?.name ?? t(($) => $.environment)}
                    baseUrl={active?.baseUrl ?? ''}
                    icon={active?.icon}
                    builtin={!active}
                  />
                  <div className={shared.details}>
                    <strong>
                      {active?.name ??
                        (settings.builtin.enabled ? t(($) => $.environment) : t(($) => $.disabled))}
                    </strong>
                    <p className={styles.hint}>
                      {settings.builtin.enabled ? settings.builtin.model : t(($) => $.disabledHint)}
                    </p>
                    {!settings.configured && (
                      <p className={styles.hint}>{t(($) => $.environmentHint)}</p>
                    )}
                  </div>
                  {settings.builtin.enabled && (
                    <Button
                      className={shared.compact}
                      motion="rise"
                      disabled={busy}
                      onClick={() => void act('/selection', 'PUT', { channelId: null })}
                    >
                      {t(($) => $.disable)}
                    </Button>
                  )}
                  {active && (
                    <OfficialChannelQuota
                      key={active.id}
                      id={active.id}
                      name={active.name}
                      view={quotas.views[active.id]}
                      busy={quotas.loading[active.id] ?? false}
                      onRefresh={quotas.refresh}
                    />
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </Shell>
  )
}
