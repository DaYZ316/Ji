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
import { ServiceList, ServiceListItem, ServiceIconButton } from '@/shared/ui/ServiceList'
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
  const { t: serviceText } = useTranslation('ai')
  const navigate = useNavigate()
  const [settings, setSettings] = useState<OfficialSettings>()
  const [icons, setIcons] = useState<Record<string, string | null>>({})
  const iconCache = useRef(new Map<string, string | null>())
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
    const scheduled = new Set<string>()
    for (const item of settings?.connections ?? []) {
      if (item.icon || iconCache.current.has(item.baseUrl) || scheduled.has(item.baseUrl)) continue
      scheduled.add(item.baseUrl)
      requestJson<{ icon: string | null }>(endpoint + '/connections/' + item.id + '/icon', {
        method: 'POST',
        signal: abort.signal,
      })
        .then((result) => {
          if (abort.signal.aborted) return
          iconCache.current.set(item.baseUrl, result.icon)
          setIcons((current) => ({ ...current, [item.baseUrl]: result.icon }))
        })
        .catch(() => {
          if (!abort.signal.aborted) iconCache.current.set(item.baseUrl, null)
        })
    }
    return () => abort.abort()
  }, [settings?.connections])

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
      <ServiceListItem
        key={item.id}
        mark={
          <ConnectionMark
            name={item.name}
            baseUrl={item.baseUrl}
            icon={item.icon ?? icons[item.baseUrl]}
          />
        }
        name={item.name}
        model={item.model}
        address={item.baseUrl}
        active={selected}
        activeLabel={serviceText(($) => $.selected)}
        confirming={deleting === item.id}
        actions={
          <>
            {selected && (
              <Tooltip content={t(($) => $.disable)}>
                <ServiceIconButton
                  action="disable"
                  disabled={busy}
                  aria-label={`${t(($) => $.disable)}：${item.name}`}
                  onClick={() => void act('/selection', 'PUT', { channelId: null })}
                />
              </Tooltip>
            )}
            {!selected && (
              <Tooltip content={t(($) => $.activate)}>
                <ServiceIconButton
                  action="use"
                  disabled={busy}
                  aria-label={`${t(($) => $.activate)}：${item.name}`}
                  onClick={() => void act('/selection', 'PUT', { channelId: item.id })}
                />
              </Tooltip>
            )}
            <Tooltip content={t(($) => $.check)}>
              <ServiceIconButton
                action="check"
                disabled={busy}
                aria-label={`${t(($) => $.check)}：${item.name}`}
                onClick={() => void act('/connections/' + item.id + '/checks', 'POST')}
              />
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
                <ServiceIconButton
                  action="delete"
                  disabled={busy}
                  aria-label={`${t(($) => $.remove)}：${item.name}`}
                  onClick={() => setDeleting(item.id)}
                />
              </Tooltip>
            )}
          </>
        }
        confirmation={
          <>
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
          </>
        }
      />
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
              <section className={styles.group}>
                <h3 className={shared.legend}>{t(($) => $.channels)}</h3>
                {settings.connections.length ||
                (!settings.configured && settings.builtin.enabled) ? (
                  <ServiceList>
                    {!settings.configured && settings.builtin.enabled && (
                      <ServiceListItem
                        mark={<ConnectionMark name={t(($) => $.environment)} baseUrl="" builtin />}
                        name={t(($) => $.environment)}
                        model={settings.builtin.model}
                        active
                        activeLabel={serviceText(($) => $.selected)}
                        actions={
                          <Tooltip content={t(($) => $.disable)}>
                            <ServiceIconButton
                              action="disable"
                              disabled={busy}
                              aria-label={t(($) => $.disable)}
                              onClick={() => void act('/selection', 'PUT', { channelId: null })}
                            />
                          </Tooltip>
                        }
                      />
                    )}
                    {settings.connections.map(row)}
                  </ServiceList>
                ) : (
                  <p className={shared.empty}>{t(($) => $.empty)}</p>
                )}
              </section>
              <aside className={`${styles.group} ${styles.quotaSidebar}`} aria-busy={busy}>
                <h3 className={shared.legend}>{t(($) => $.current)}</h3>
                <div className={styles.current}>
                  <ConnectionMark
                    name={active?.name ?? t(($) => $.environment)}
                    baseUrl={active?.baseUrl ?? ''}
                    icon={active?.icon ?? (active && icons[active.baseUrl])}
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
