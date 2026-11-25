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
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import type { Connection, Settings } from './AiSettings'
import { ServiceList, ServiceListItem, ServiceIconButton } from '@/shared/ui/ServiceList'
import { ConnectionMark } from './ConnectionMark'
import { loadConnectionIcon } from './loadConnectionIcon'
import { OfficialChannelQuota } from './OfficialChannelQuota'
import { useOfficialQuotas } from './useOfficialQuotas'
import shared from './AiSettings.module.css'
import styles from './OfficialAiPage.module.css'

type OfficialSettings = Pick<Settings, 'builtin' | 'connections' | 'presets'> & {
  configured: boolean
  activeChannelId: string | null
  fastChannelId: string | null
  fastBuiltin: { enabled: boolean; name: string; model: string }
}
type Check = { model: string; durationMs: number; checkedAt: string }
const endpoint = '/api/v1/admin/ai'

export function OfficialAiPage() {
  const { t } = useTranslation('officialAi')
  const { t: serviceText } = useTranslation('ai')
  const navigate = useNavigate()
  const [settings, setSettings] = useState<OfficialSettings>()
  const [icons, setIcons] = useState<Record<string, string | null>>({})
  const [resolvedConnections, setResolvedConnections] = useState<Connection[]>()
  const iconCache = useRef(new Map<string, string | null>())
  const [error, setError] = useState<ErrorDescription>()
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<string>()
  const [checkResult, setCheckResult] = useState<string>()
  const controller = useRef<AbortController | null>(null)
  const pending = useRef(false)
  const reveal = useReveal<HTMLDivElement>()
  const active = settings?.connections.find((item) => item.id === settings.activeChannelId)
  const activeFast = settings?.connections.find((item) => item.id === settings.fastChannelId)
  const quotas = useOfficialQuotas(active)
  useErrorNotification('official-ai', error)

  useEffect(() => {
    const abort = new AbortController()
    const connections = settings?.connections
    if (!connections) return
    const scheduled = new Map<string, Promise<string | null>>()
    async function resolve(item: Connection) {
      if (item.icon) return loadConnectionIcon(item.icon)
      if (iconCache.current.has(item.baseUrl)) return iconCache.current.get(item.baseUrl) ?? null
      let task = scheduled.get(item.baseUrl)
      if (!task) {
        task = requestJson<{ icon: string | null }>(
          endpoint + '/connections/' + item.id + '/icon',
          {
            method: 'POST',
            signal: abort.signal,
          },
        )
          .then((result) => loadConnectionIcon(result.icon))
          .catch(() => null)
        scheduled.set(item.baseUrl, task)
      }
      const icon = await task
      if (!abort.signal.aborted) iconCache.current.set(item.baseUrl, icon)
      return icon
    }
    void Promise.all(connections.map(async (item) => [item.id, await resolve(item)] as const)).then(
      (entries) => {
        if (abort.signal.aborted) return
        setIcons(Object.fromEntries(entries))
        setResolvedConnections(connections)
      },
    )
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
    const fastSelected = item.id === settings?.fastChannelId
    return (
      <ServiceListItem
        key={item.id}
        mark={
          <ConnectionMark
            className={styles.channelMark}
            name={item.name}
            baseUrl={item.baseUrl}
            icon={icons[item.id]}
          />
        }
        name={item.name}
        model={fastSelected ? `${item.model} · ${t(($) => $.fastActive)}` : item.model}
        address={item.baseUrl}
        active={selected}
        activeLabel={serviceText(($) => $.selected)}
        confirming={deleting === item.id}
        actions={
          <>
            {settings?.configured && (
              <Button
                type="button"
                variant={fastSelected ? 'brand-soft' : 'secondary'}
                size="sm"
                motion="rise"
                disabled={busy}
                onClick={() =>
                  void act('/fast-selection', 'PUT', {
                    channelId: fastSelected ? null : item.id,
                  })
                }
              >
                {fastSelected ? t(($) => $.clearFast) : t(($) => $.setFast)}
              </Button>
            )}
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
            {!selected && !fastSelected && (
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
              variant="danger-soft"
              size="sm"
              motion="rise"
              disabled={busy}
              onClick={() => void act('/connections/' + item.id, 'DELETE')}
            >
              {t(($) => $.confirmRemove)}
            </Button>
            <Button
              variant="secondary"
              size="sm"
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
            width="auto"
            disabled={busy}
            onClick={() => void navigate('/admin/ai/connections/new')}
          >
            {t(($) => $.addTitle)}
            <AddIcon />
          </Button>
        </header>
        {!settings || resolvedConnections !== settings.connections ? (
          !settings && error ? (
            <p className={styles.hint}>{t(($) => $.unavailable)}</p>
          ) : (
            <LoadingRegion
              pending
              label={t(($) => $.loading)}
              fallback={
                <div className={styles.channelLayout} aria-hidden="true">
                  <section className={styles.group}>
                    <h3 className={shared.legend}>{t(($) => $.channels)}</h3>
                    <ServiceList>
                      {Array.from({ length: settings?.connections.length || 3 }, (_, index) => (
                        <li className={styles.loadingRow} key={index}>
                          <span className={styles.loadingMark}>
                            <Skeleton shape="rectangle" />
                          </span>
                          <div className={styles.loadingLines}>
                            <Skeleton />
                            <Skeleton />
                          </div>
                          <Skeleton shape="circle" />
                        </li>
                      ))}
                    </ServiceList>
                  </section>
                  <aside className={styles.group}>
                    <h3 className={shared.legend}>{t(($) => $.current)}</h3>
                    <div className={styles.current}>
                      <span className={styles.loadingMark}>
                        <Skeleton shape="rectangle" />
                      </span>
                      <div className={styles.loadingLines}>
                        <Skeleton />
                        <Skeleton />
                      </div>
                    </div>
                  </aside>
                </div>
              }
            />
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
                    icon={active && icons[active.id]}
                    builtin={!active}
                  />
                  <div className={shared.details}>
                    <span className={styles.hint}>{t(($) => $.deepRole)}</span>
                    <strong>
                      {active?.name ??
                        (settings.builtin.enabled ? t(($) => $.environment) : t(($) => $.disabled))}
                    </strong>
                    <p className={styles.hint}>
                      {settings.builtin.enabled ? settings.builtin.model : t(($) => $.disabledHint)}
                    </p>
                    <span className={styles.hint}>{t(($) => $.fastRole)}</span>
                    <p className={styles.hint}>
                      {activeFast
                        ? `${activeFast.name} · ${activeFast.model}`
                        : settings.fastBuiltin?.enabled &&
                            settings.fastBuiltin.model !== settings.builtin.model
                          ? settings.fastBuiltin.model
                          : t(($) => $.fastFollowDeep)}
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
