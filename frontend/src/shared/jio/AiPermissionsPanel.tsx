import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { TextButton } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type PermissionAccess,
  type PermissionDomain,
  type PermissionGroup,
  refreshAgentPreferences,
  savePermissionPreferences,
  useAgentPreferences,
} from './outputPreferences'
import styles from './AiPermissionsPanel.module.css'

type GlobalMode = 'all' | 'read-only' | 'none' | 'custom'
type PresetMode = Exclude<GlobalMode, 'custom'>
type DomainLevel = 'off' | 'read' | 'all' | 'custom'
type SelectableDomainLevel = Exclude<DomainLevel, 'custom'>

const SAVE_DEBOUNCE_MS = 280

function deriveGlobalMode(
  totalCount: number,
  allWriteIds: readonly string[],
  disabledSet: ReadonlySet<string>,
): GlobalMode {
  if (totalCount === 0) return 'all'
  if (disabledSet.size === 0) return 'all'
  if (disabledSet.size === totalCount) return 'none'
  if (
    allWriteIds.length > 0 &&
    disabledSet.size === allWriteIds.length &&
    allWriteIds.every((id) => disabledSet.has(id))
  ) {
    return 'read-only'
  }
  return 'custom'
}

function getDomainLevel(
  readTotal: number,
  readEnabled: number,
  writeTotal: number,
  writeEnabled: number,
): DomainLevel {
  if (readEnabled === 0 && writeEnabled === 0) return 'off'
  if (readEnabled === readTotal && writeEnabled === writeTotal) return 'all'
  if (writeTotal > 0 && readEnabled === readTotal && writeEnabled === 0) return 'read'
  return 'custom'
}

function sameIdSet(current: ReadonlySet<string>, next: readonly string[]): boolean {
  const nextSet = new Set(next)
  if (current.size !== nextSet.size) return false
  for (const id of nextSet) {
    if (!current.has(id)) return false
  }
  return true
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <span className={styles.chevronBox} aria-hidden="true">
      <svg
        className={styles.chevron}
        data-open={open || undefined}
        viewBox="0 0 16 16"
        fill="none"
      >
        <path
          d="M4.5 6.25 8 9.75l3.5-3.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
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
  const customizePanelId = `${baseId}-${idPrefix}-customize`
  const saved = useAgentPreferences()

  const [draftDisabled, setDraftDisabled] = useState<string[]>()
  const [pendingSync, setPendingSync] = useState(false)
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const [expanded, setExpanded] = useState<Partial<Record<PermissionDomain, boolean>>>({})
  const [customizeOpen, setCustomizeOpen] = useState(() => {
    const initialItems = (saved?.permissions.catalog ?? []).flatMap((group) => group.items)
    const initialWriteIds = initialItems
      .filter((item) => item.access === 'WRITE')
      .map((item) => item.id)
    const initialDisabled = new Set(saved?.permissions.disabledTools ?? [])
    return deriveGlobalMode(initialItems.length, initialWriteIds, initialDisabled) === 'custom'
  })

  const controllerRef = useRef<AbortController>(undefined)
  const savedRef = useRef(saved)
  const debounceTimerRef = useRef<number | undefined>(undefined)
  const inFlightRef = useRef(false)
  const queuedTargetRef = useRef<string[] | undefined>(undefined)
  const initializedCustomRef = useRef((saved?.permissions.catalog ?? []).some((g) => g.items.length > 0))

  useEffect(() => {
    savedRef.current = saved
  }, [saved])

  usePageExitWarning(
    pendingSync,
    t(($) => $.permissions.saving),
  )

  useEffect(() => {
    const abort = new AbortController()
    controllerRef.current = abort
    void refreshAgentPreferences(abort.signal)
      .catch((failure: unknown) => {
        if (!abort.signal.aborted && !savedRef.current) {
          toast.showError({ id: 'ai-permissions-load', error: describeError(failure) })
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => {
      if (debounceTimerRef.current !== undefined) {
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = undefined
      }
      abort.abort()
    }
  }, [toast])

  const catalog = useMemo(() => saved?.permissions.catalog ?? [], [saved])
  const disabledSet = useMemo(
    () => new Set(draftDisabled ?? saved?.permissions.disabledTools ?? []),
    [draftDisabled, saved],
  )

  const allItems = useMemo(() => catalog.flatMap((group) => group.items), [catalog])
  const allIds = useMemo(() => allItems.map((item) => item.id), [allItems])
  const allWriteIds = useMemo(
    () => allItems.filter((item) => item.access === 'WRITE').map((item) => item.id),
    [allItems],
  )
  const readItemsAll = useMemo(
    () => allItems.filter((item) => item.access === 'READ'),
    [allItems],
  )
  const writeItemsAll = useMemo(
    () => allItems.filter((item) => item.access === 'WRITE'),
    [allItems],
  )

  const totalCount = allItems.length
  const enabledCount = allItems.filter((item) => !disabledSet.has(item.id)).length
  const readTotal = readItemsAll.length
  const readEnabled = readItemsAll.filter((item) => !disabledSet.has(item.id)).length
  const writeTotal = writeItemsAll.length
  const writeEnabled = writeItemsAll.filter((item) => !disabledSet.has(item.id)).length

  const globalMode = useMemo(
    () => deriveGlobalMode(totalCount, allWriteIds, disabledSet),
    [totalCount, allWriteIds, disabledSet],
  )

  useEffect(() => {
    if (initializedCustomRef.current || totalCount === 0) return
    initializedCustomRef.current = true
    if (globalMode === 'custom') {
      setCustomizeOpen(true)
    }
  }, [globalMode, totalCount])

  const flushQueue = useCallback(async () => {
    const signal = controllerRef.current?.signal
    if (!signal || signal.aborted || inFlightRef.current) return
    if (queuedTargetRef.current === undefined) {
      if (debounceTimerRef.current === undefined) setPendingSync(false)
      return
    }
    if (!savedRef.current) return

    inFlightRef.current = true
    setPendingSync(true)
    try {
      while (!signal.aborted && queuedTargetRef.current !== undefined) {
        const target = queuedTargetRef.current
        queuedTargetRef.current = undefined
        const currentSaved = savedRef.current
        if (!currentSaved) break
        const updated = await savePermissionPreferences(target, currentSaved.version, signal)
        savedRef.current = updated
      }
      if (
        !signal.aborted &&
        debounceTimerRef.current === undefined &&
        queuedTargetRef.current === undefined
      ) {
        setDraftDisabled(undefined)
        setPendingSync(false)
      }
    } catch (failure) {
      queuedTargetRef.current = undefined
      if (debounceTimerRef.current !== undefined) {
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = undefined
      }
      if (!signal.aborted) {
        toast.showError({ id: 'ai-permissions-save', error: describeError(failure) })
        setDraftDisabled(undefined)
        setPendingSync(false)
        try {
          await refreshAgentPreferences(signal)
        } catch {
          /* 已提示保存失败，读取失败时保留上次确认状态 */
        }
      }
    } finally {
      inFlightRef.current = false
      if (
        !signal.aborted &&
        queuedTargetRef.current !== undefined &&
        debounceTimerRef.current === undefined
      ) {
        void flushQueue()
      }
    }
  }, [toast])

  function scheduleSave(nextDisabled: string[], immediate: boolean) {
    if (!savedRef.current || sameIdSet(disabledSet, nextDisabled)) return
    setDraftDisabled(nextDisabled)
    setPendingSync(true)
    if (debounceTimerRef.current !== undefined) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = undefined
    }
    if (immediate) {
      queuedTargetRef.current = nextDisabled
      void flushQueue()
    } else {
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = undefined
        queuedTargetRef.current = nextDisabled
        void flushQueue()
      }, SAVE_DEBOUNCE_MS)
    }
  }

  function applyGlobalMode(mode: PresetMode) {
    if (totalCount === 0 || globalMode === mode) return
    if (mode === 'all') scheduleSave([], true)
    else if (mode === 'read-only') scheduleSave(allWriteIds, true)
    else scheduleSave(allIds, true)
  }

  function applyDomainLevel(group: PermissionGroup, level: SelectableDomainLevel) {
    const next = new Set(disabledSet)
    for (const item of group.items) {
      const enable =
        level === 'all' || (level === 'read' && item.access === 'READ')
      if (enable) next.delete(item.id)
      else next.add(item.id)
    }
    scheduleSave(Array.from(next), true)
  }

  function toggleGroupAccess(group: PermissionGroup, access: PermissionAccess, enabled: boolean) {
    const next = new Set(disabledSet)
    for (const item of group.items) {
      if (item.access === access) {
        if (enabled) next.delete(item.id)
        else next.add(item.id)
      }
    }
    scheduleSave(Array.from(next), true)
  }

  function toggleTool(toolId: string, enabled: boolean) {
    const next = new Set(disabledSet)
    if (enabled) next.delete(toolId)
    else next.add(toolId)
    scheduleSave(Array.from(next), false)
  }

  const allDomainsExpanded =
    catalog.length > 0 && catalog.every((group) => Boolean(expanded[group.domain]))

  function toggleAllDomainsExpanded() {
    if (allDomainsExpanded) {
      setExpanded({})
      return
    }
    const next: Partial<Record<PermissionDomain, boolean>> = {}
    for (const group of catalog) {
      next[group.domain] = true
    }
    setExpanded(next)
  }

  if (!loaded && catalog.length === 0) {
    return (
      <div className={styles.loading}>
        <LoadingState label={t(($) => $.permissions.loading)} layout="block" />
      </div>
    )
  }

  const modes: readonly { id: PresetMode; title: string; description: string }[] = [
    {
      id: 'all',
      title: t(($) => $.permissions.modes.all.title),
      description: t(($) => $.permissions.modes.all.description),
    },
    {
      id: 'read-only',
      title: t(($) => $.permissions.modes.readOnly.title),
      description: t(($) => $.permissions.modes.readOnly.description),
    },
    {
      id: 'none',
      title: t(($) => $.permissions.modes.none.title),
      description: t(($) => $.permissions.modes.none.description),
    },
  ]

  const activeModeMeta = modes.find((mode) => mode.id === globalMode)
  const customizeStateText =
    globalMode === 'all'
      ? t(($) => $.permissions.customizeStateAll, { count: catalog.length })
      : globalMode === 'read-only'
        ? t(($) => $.permissions.customizeStateReadOnly, { count: catalog.length })
        : globalMode === 'none'
          ? t(($) => $.permissions.customizeStateNone, { count: catalog.length })
          : t(($) => $.permissions.customizeStateCustom, {
              enabled: enabledCount,
              total: totalCount,
            })

  const showStatusStripOnDesktop = globalMode === 'custom' || pendingSync

  return (
    <div className={styles.root} data-compact={compact || undefined}>
      <div className={styles.modeSection}>
        <div
          className={styles.modeGrid}
          role="radiogroup"
          aria-label={t(($) => $.permissions.modesLabel)}
        >
          {modes.map((mode) => {
            const active = globalMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={styles.modeCard}
                data-active={active || undefined}
                disabled={totalCount === 0}
                onClick={() => applyGlobalMode(mode.id)}
              >
                <span className={styles.modeCardHead}>
                  <span className={styles.modeCardTitle}>{mode.title}</span>
                  {active && (
                    <span className={styles.activeBadge}>{t(($) => $.permissions.currentBadge)}</span>
                  )}
                </span>
                <span className={styles.modeCardDesc}>{mode.description}</span>
              </button>
            )
          })}
        </div>

        <div
          className={styles.statusRow}
          data-compact-only={!showStatusStripOnDesktop || undefined}
        >
          <div className={styles.statusMain}>
            {globalMode === 'custom' ? (
              <>
                <span className={styles.customBadge}>{t(($) => $.permissions.customBadge)}</span>
                <span className={styles.statusText}>
                  {t(($) => $.permissions.summaryBreakdown, {
                    readEnabled,
                    readTotal,
                    writeEnabled,
                    writeTotal,
                  })}
                </span>
              </>
            ) : (
              activeModeMeta && <p className={styles.compactModeDesc}>{activeModeMeta.description}</p>
            )}
          </div>
          {pendingSync && (
            <span className={styles.savingHint} role="status" aria-live="polite">
              {t(($) => $.permissions.saving)}
            </span>
          )}
        </div>
      </div>

      <div className={styles.customizeSection}>
        <button
          type="button"
          className={styles.customizeTrigger}
          aria-expanded={customizeOpen}
          aria-controls={customizePanelId}
          onClick={() => setCustomizeOpen((open) => !open)}
        >
          <span className={styles.customizeTitle}>{t(($) => $.permissions.customizeTitle)}</span>
          <span className={styles.customizeRight}>
            <span className={styles.customizeState}>{customizeStateText}</span>
            <ChevronIcon open={customizeOpen} />
          </span>
        </button>

        <div
          id={customizePanelId}
          className={styles.reveal}
          data-open={customizeOpen || undefined}
          inert={!customizeOpen}
        >
          <div className={styles.revealBody}>
            <div className={styles.customizeBody}>
              <div className={styles.listToolbar}>
                <span className={styles.listSummary}>
                  {t(($) => $.permissions.summaryCounts, {
                    enabled: enabledCount,
                    total: totalCount,
                  })}
                  {' · '}
                  {t(($) => $.permissions.summaryBreakdown, {
                    readEnabled,
                    readTotal,
                    writeEnabled,
                    writeTotal,
                  })}
                </span>
                <TextButton size="sm" tone="muted" onClick={toggleAllDomainsExpanded}>
                  {allDomainsExpanded
                    ? t(($) => $.permissions.collapseAll)
                    : t(($) => $.permissions.expandAll)}
                </TextButton>
              </div>

              <div
                className={styles.domainList}
                role="region"
                aria-label={t(($) => $.permissions.title)}
              >
                {catalog.map((group) => {
                  const readItems = group.items.filter((item) => item.access === 'READ')
                  const writeItems = group.items.filter((item) => item.access === 'WRITE')
                  const readEnabledCount = readItems.filter(
                    (item) => !disabledSet.has(item.id),
                  ).length
                  const writeEnabledCount = writeItems.filter(
                    (item) => !disabledSet.has(item.id),
                  ).length
                  const groupEnabledCount = readEnabledCount + writeEnabledCount
                  const domainLevel = getDomainLevel(
                    readItems.length,
                    readEnabledCount,
                    writeItems.length,
                    writeEnabledCount,
                  )
                  const isOpen = Boolean(expanded[group.domain])
                  const detailId = `${baseId}-${idPrefix}-${group.domain}`
                  const domainMeta = t(($) => $.permissions.domains[group.domain], {
                    returnObjects: true,
                  }) as { name: string; description: string }

                  const levelOptions: readonly { value: SelectableDomainLevel; label: string }[] =
                    writeItems.length > 0
                      ? [
                          { value: 'off', label: t(($) => $.permissions.levelOff) },
                          { value: 'read', label: t(($) => $.permissions.levelRead) },
                          { value: 'all', label: t(($) => $.permissions.levelAll) },
                        ]
                      : [
                          { value: 'off', label: t(($) => $.permissions.levelOff) },
                          { value: 'all', label: t(($) => $.permissions.levelOn) },
                        ]

                  const accessSections = [
                    {
                      access: 'READ' as const,
                      items: readItems,
                      enabledCount: readEnabledCount,
                      heading: t(($) => $.permissions.readCapabilities),
                    },
                    {
                      access: 'WRITE' as const,
                      items: writeItems,
                      enabledCount: writeEnabledCount,
                      heading: t(($) => $.permissions.writeCapabilities),
                    },
                  ].filter((section) => section.items.length > 0)

                  return (
                    <section key={group.domain} className={styles.domainItem}>
                      <div className={styles.domainHeader}>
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
                              {domainLevel === 'custom' ? (
                                <span className={styles.customTag}>
                                  {t(($) => $.permissions.domainCustom, {
                                    enabled: groupEnabledCount,
                                    total: group.items.length,
                                  })}
                                </span>
                              ) : (
                                <span className={styles.groupCount}>
                                  {groupEnabledCount}/{group.items.length}
                                </span>
                              )}
                            </span>
                            <span className={styles.groupDesc}>{domainMeta.description}</span>
                          </span>
                        </button>

                        <div
                          className={styles.levelGroup}
                          role="group"
                          aria-label={domainMeta.name}
                        >
                          {levelOptions.map((option) => {
                            const selected = domainLevel === option.value
                            return (
                              <button
                                key={option.value}
                                type="button"
                                className={styles.levelBtn}
                                aria-pressed={selected}
                                data-selected={selected || undefined}
                                onClick={() => applyDomainLevel(group, option.value)}
                              >
                                {option.label}
                              </button>
                            )
                          })}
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
                            {accessSections.map((section) => {
                              const allSectionEnabled =
                                section.enabledCount === section.items.length
                              return (
                                <div key={section.access} className={styles.accessSection}>
                                  <div className={styles.accessHeader}>
                                    <h4 className={styles.accessHeading}>
                                      {section.heading}{' '}
                                      <span className={styles.accessCount}>
                                        ({section.enabledCount}/{section.items.length})
                                      </span>
                                    </h4>
                                    <TextButton
                                      size="sm"
                                      tone="muted"
                                      onClick={() =>
                                        toggleGroupAccess(group, section.access, !allSectionEnabled)
                                      }
                                    >
                                      {allSectionEnabled
                                        ? t(($) => $.permissions.disableGroup)
                                        : t(($) => $.permissions.enableGroup)}
                                    </TextButton>
                                  </div>
                                  <ul className={styles.itemList}>
                                    {section.items.map((item) => {
                                      const itemChecked = !disabledSet.has(item.id)
                                      const switchId = `${detailId}-item-${item.id}`
                                      const itemMeta = t(
                                        ($) =>
                                          $.permissions.tools[
                                            item.id as keyof typeof $.permissions.tools
                                          ],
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
                                              <span className={styles.itemDesc}>
                                                {itemMeta.description}
                                              </span>
                                            )}
                                          </label>
                                          <Switch
                                            id={switchId}
                                            checked={itemChecked}
                                            onCheckedChange={(checked) =>
                                              toggleTool(item.id, checked)
                                            }
                                          />
                                        </li>
                                      )
                                    })}
                                  </ul>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    </section>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
