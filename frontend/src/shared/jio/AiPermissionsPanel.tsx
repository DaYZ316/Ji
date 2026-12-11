import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { useToast } from '@/shared/ui/toast/toastContext'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import {
  type PermissionAccess,
  type PermissionDomain,
  type PermissionGroup,
  refreshAgentPreferences,
  savePermissionPreferences,
  useAgentPreferences,
} from './outputPreferences'
import styles from './AiPermissionsPanel.module.css'

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={styles.chevron}
      data-open={open || undefined}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 6.25 8 9.75l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AiPermissionsPanel({
  compact = false,
  idPrefix = 'ai-perm',
}: {
  compact?: boolean
  idPrefix?: string
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const baseId = useId()
  const saved = useAgentPreferences()
  const [optimisticDisabled, setOptimisticDisabled] = useState<string[]>()
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const [expanded, setExpanded] = useState<Partial<Record<PermissionDomain, boolean>>>({})
  const controller = useRef<AbortController>(undefined)
  const pending = useRef(false)
  const savedRef = useRef(saved)

  useEffect(() => {
    savedRef.current = saved
  }, [saved])

  usePageExitWarning(
    busy,
    t(($) => $.permissions.saving),
  )

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void refreshAgentPreferences(abort.signal)
      .catch((failure: unknown) => {
        if (!abort.signal.aborted && !savedRef.current) {
          toast.showError({ id: 'ai-permissions-load', error: describeError(failure) })
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => abort.abort()
  }, [toast])

  const catalog = useMemo(() => saved?.permissions.catalog ?? [], [saved])
  const disabledSet = useMemo(
    () => new Set(optimisticDisabled ?? saved?.permissions.disabledTools ?? []),
    [optimisticDisabled, saved],
  )

  const allItems = useMemo(() => catalog.flatMap((group) => group.items), [catalog])
  const totalCount = allItems.length
  const enabledCount = allItems.filter((item) => !disabledSet.has(item.id)).length
  const allWriteIds = useMemo(
    () => allItems.filter((item) => item.access === 'WRITE').map((item) => item.id),
    [allItems],
  )
  const isAllEnabled = totalCount > 0 && disabledSet.size === 0
  const isReadOnlyPreset =
    totalCount > 0 &&
    allWriteIds.length > 0 &&
    disabledSet.size === allWriteIds.length &&
    allWriteIds.every((id) => disabledSet.has(id))

  async function commit(nextDisabled: string[]) {
    const signal = controller.current?.signal
    if (!saved || !signal || signal.aborted || pending.current) return
    pending.current = true
    setOptimisticDisabled(nextDisabled)
    setBusy(true)
    try {
      await savePermissionPreferences(nextDisabled, saved.version, signal)
      if (!signal.aborted) setOptimisticDisabled(undefined)
    } catch (failure) {
      if (!signal.aborted) {
        toast.showError({ id: 'ai-permissions-save', error: describeError(failure) })
        setOptimisticDisabled(undefined)
        try {
          await refreshAgentPreferences(signal)
        } catch {
          /* 已提示保存失败，读取失败时保留上次确认状态 */
        }
      }
    } finally {
      pending.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  function toggleTool(toolId: string, enabled: boolean) {
    const next = new Set(disabledSet)
    if (enabled) next.delete(toolId)
    else next.add(toolId)
    void commit(Array.from(next))
  }

  function toggleGroupAccess(group: PermissionGroup, access: PermissionAccess, enabled: boolean) {
    const next = new Set(disabledSet)
    for (const item of group.items) {
      if (item.access === access) {
        if (enabled) next.delete(item.id)
        else next.add(item.id)
      }
    }
    void commit(Array.from(next))
  }

  function applyAllEnabled() {
    if (isAllEnabled) return
    void commit([])
  }

  function applyReadOnly() {
    if (isReadOnlyPreset) return
    void commit(allWriteIds)
  }

  if (!loaded && catalog.length === 0) {
    return (
      <div className={styles.loading}>
        <LoadingState label={t(($) => $.permissions.loading)} layout="block" />
      </div>
    )
  }

  return (
    <div className={styles.root} data-compact={compact || undefined}>
      <div className={styles.toolbar}>
        <p className={styles.summary}>
          {t(($) => $.permissions.summary, { enabled: enabledCount, total: totalCount })}
        </p>
        <div className={styles.presets}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            width="auto"
            disabled={busy || isAllEnabled || totalCount === 0}
            onClick={applyAllEnabled}
          >
            {t(($) => $.permissions.presetAll)}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            width="auto"
            disabled={busy || isReadOnlyPreset || allWriteIds.length === 0}
            onClick={applyReadOnly}
          >
            {t(($) => $.permissions.presetReadOnly)}
          </Button>
        </div>
      </div>

      <fieldset
        className={styles.groups}
        disabled={busy}
        aria-busy={busy}
        aria-label={t(($) => $.permissions.title)}
      >
        {catalog.map((group) => {
          const readItems = group.items.filter((item) => item.access === 'READ')
          const writeItems = group.items.filter((item) => item.access === 'WRITE')
          const readEnabledCount = readItems.filter((item) => !disabledSet.has(item.id)).length
          const writeEnabledCount = writeItems.filter((item) => !disabledSet.has(item.id)).length
          const readChecked = readItems.length > 0 && readEnabledCount === readItems.length
          const readPartial = readEnabledCount > 0 && readEnabledCount < readItems.length
          const writeChecked = writeItems.length > 0 && writeEnabledCount === writeItems.length
          const writePartial = writeEnabledCount > 0 && writeEnabledCount < writeItems.length
          const groupEnabledCount = readEnabledCount + writeEnabledCount
          const isOpen = Boolean(expanded[group.domain])
          const detailId = `${baseId}-${idPrefix}-${group.domain}`
          const domainMeta = t(($) => $.permissions.domains[group.domain], {
            returnObjects: true,
          }) as { name: string; description: string }

          return (
            <section key={group.domain} className={styles.group}>
              <div className={styles.groupHeader}>
                <button
                  type="button"
                  className={styles.expandButton}
                  aria-expanded={isOpen}
                  aria-controls={detailId}
                  onClick={() =>
                    setExpanded((current) => ({
                      ...current,
                      [group.domain]: !current[group.domain],
                    }))
                  }
                >
                  <ChevronIcon open={isOpen} />
                  <span className={styles.groupCopy}>
                    <span className={styles.groupTitleRow}>
                      <span className={styles.groupTitle}>{domainMeta.name}</span>
                      <span className={styles.groupCount}>
                        {groupEnabledCount}/{group.items.length}
                      </span>
                    </span>
                    <span className={styles.groupDesc}>{domainMeta.description}</span>
                  </span>
                </button>

                <div className={styles.groupToggles}>
                  {readItems.length > 0 && (
                    <div className={styles.accessControl} data-partial={readPartial || undefined}>
                      <label htmlFor={`${detailId}-read`} className={styles.accessLabel}>
                        {t(($) => $.permissions.read)}
                        {readPartial && (
                          <span className={styles.partialNote}>
                            ({readEnabledCount}/{readItems.length})
                          </span>
                        )}
                      </label>
                      <Switch
                        id={`${detailId}-read`}
                        checked={readChecked || readPartial}
                        disabled={busy}
                        onCheckedChange={(checked) =>
                          toggleGroupAccess(group, 'READ', readPartial ? true : checked)
                        }
                      />
                    </div>
                  )}
                  {writeItems.length > 0 && (
                    <div className={styles.accessControl} data-partial={writePartial || undefined}>
                      <label htmlFor={`${detailId}-write`} className={styles.accessLabel}>
                        {t(($) => $.permissions.write)}
                        {writePartial && (
                          <span className={styles.partialNote}>
                            ({writeEnabledCount}/{writeItems.length})
                          </span>
                        )}
                      </label>
                      <Switch
                        id={`${detailId}-write`}
                        checked={writeChecked || writePartial}
                        disabled={busy}
                        onCheckedChange={(checked) =>
                          toggleGroupAccess(group, 'WRITE', writePartial ? true : checked)
                        }
                      />
                    </div>
                  )}
                </div>
              </div>

              <div
                id={detailId}
                className={styles.reveal}
                data-open={isOpen || undefined}
                inert={!isOpen}
              >
                <div className={styles.revealBody}>
                  <div className={styles.detailInner}>
                    {readItems.length > 0 && (
                      <div className={styles.accessSection}>
                        <h4 className={styles.accessHeading}>
                          {t(($) => $.permissions.readCapabilities)}
                        </h4>
                        <ul className={styles.itemList}>
                          {readItems.map((item) => {
                            const itemChecked = !disabledSet.has(item.id)
                            const switchId = `${detailId}-item-${item.id}`
                            const itemMeta = t(
                              ($) =>
                                $.permissions.tools[item.id as keyof typeof $.permissions.tools],
                              {
                                returnObjects: true,
                                defaultValue: { name: item.id, description: '' },
                              },
                            ) as { name: string; description: string }
                            return (
                              <li key={item.id} className={styles.itemRow}>
                                <label htmlFor={switchId} className={styles.itemCopy}>
                                  <span className={styles.itemName}>{itemMeta.name}</span>
                                  {itemMeta.description && (
                                    <span className={styles.itemDesc}>{itemMeta.description}</span>
                                  )}
                                </label>
                                <Switch
                                  id={switchId}
                                  checked={itemChecked}
                                  disabled={busy}
                                  onCheckedChange={(checked) => toggleTool(item.id, checked)}
                                />
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}

                    {writeItems.length > 0 && (
                      <div className={styles.accessSection}>
                        <h4 className={styles.accessHeading}>
                          {t(($) => $.permissions.writeCapabilities)}
                        </h4>
                        <ul className={styles.itemList}>
                          {writeItems.map((item) => {
                            const itemChecked = !disabledSet.has(item.id)
                            const switchId = `${detailId}-item-${item.id}`
                            const itemMeta = t(
                              ($) =>
                                $.permissions.tools[item.id as keyof typeof $.permissions.tools],
                              {
                                returnObjects: true,
                                defaultValue: { name: item.id, description: '' },
                              },
                            ) as { name: string; description: string }
                            return (
                              <li key={item.id} className={styles.itemRow}>
                                <label htmlFor={switchId} className={styles.itemCopy}>
                                  <span className={styles.itemName}>{itemMeta.name}</span>
                                  {itemMeta.description && (
                                    <span className={styles.itemDesc}>{itemMeta.description}</span>
                                  )}
                                </label>
                                <Switch
                                  id={switchId}
                                  checked={itemChecked}
                                  disabled={busy}
                                  onCheckedChange={(checked) => toggleTool(item.id, checked)}
                                />
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )
        })}
      </fieldset>
    </div>
  )
}
