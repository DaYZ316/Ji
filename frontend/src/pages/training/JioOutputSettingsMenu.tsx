import { type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import {
  type OutputPreferences,
  refreshAgentPreferences,
  saveOutputPreferences,
  useAgentPreferences,
} from '@/shared/jio/outputPreferences'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { useToast } from '@/shared/ui/toast/toastContext'
import styles from './JioOutputSettingsMenu.module.css'

function isWithinMenu(
  panelNode: HTMLElement | null,
  triggerNode: HTMLButtonElement | null,
  target: EventTarget | null,
) {
  if (!(target instanceof Node)) return false
  if (panelNode?.contains(target) || triggerNode?.contains(target)) return true
  if (target instanceof Element) {
    return Boolean(target.closest('[data-scrollbar-overlay], [data-radix-popper-content-wrapper]'))
  }
  return false
}

export function JioOutputSettingsMenu({
  open,
  triggerRef,
  onClose,
}: {
  open: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  onClose: () => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const headingId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const saveController = useRef<AbortController>(undefined)
  const pending = useRef(false)
  const saved = useAgentPreferences()
  const [optimistic, setOptimistic] = useState<OutputPreferences>()
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const openRef = useRef(open)
  const hasSavedRef = useRef(saved !== undefined)
  const shown = optimistic ?? saved?.output

  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    hasSavedRef.current = saved !== undefined
  }, [saved])

  usePageExitWarning(
    busy,
    t(($) => $.outputSettings.saving),
  )

  useEffect(() => {
    const abort = new AbortController()
    saveController.current = abort
    return () => abort.abort()
  }, [])

  useEffect(() => {
    if (!open) return
    const abort = new AbortController()
    void refreshAgentPreferences(abort.signal)
      .catch((failure: unknown) => {
        if (!abort.signal.aborted && !hasSavedRef.current)
          toast.showError({ id: 'ai-output-load', error: describeError(failure) })
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => abort.abort()
  }, [open, toast])

  useLayoutEffect(() => {
    if (!open) return
    const button = triggerRef.current
    const menu = panelRef.current
    if (!button || !menu) return

    const syncOrigin = () => {
      const buttonRect = button.getBoundingClientRect()
      const menuRect = menu.getBoundingClientRect()
      if (!menuRect.width) return
      const originX = Math.max(
        24,
        Math.min(buttonRect.left + buttonRect.width / 2 - menuRect.left, menuRect.width - 24),
      )
      menu.style.setProperty('--settings-origin-x', `${originX}px`)
    }

    syncOrigin()
    const observer = new ResizeObserver(syncOrigin)
    observer.observe(button)
    observer.observe(menu)
    window.addEventListener('resize', syncOrigin)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', syncOrigin)
    }
  }, [open, triggerRef])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!isWithinMenu(panelRef.current, triggerRef.current, event.target)) onClose()
    }
    const focusIn = (event: FocusEvent) => {
      const target = event.target
      if (
        target instanceof Element &&
        target !== document.body &&
        !isWithinMenu(panelRef.current, triggerRef.current, target)
      ) {
        onClose()
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      onClose()
      triggerRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', focusIn)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', focusIn)
      document.removeEventListener('keydown', escape)
    }
  }, [open, onClose, triggerRef])

  async function save(key: keyof OutputPreferences, checked: boolean) {
    const signal = saveController.current?.signal
    if (!shown || !saved || !signal || signal.aborted || pending.current) return
    pending.current = true
    const next = { ...shown, [key]: checked }
    setOptimistic(next)
    setBusy(true)
    try {
      await saveOutputPreferences(next, saved.version, signal)
      if (!signal.aborted) setOptimistic(undefined)
    } catch (failure) {
      if (!signal.aborted) {
        toast.showError({ id: 'ai-output-save', error: describeError(failure) })
        setOptimistic(undefined)
        try {
          await refreshAgentPreferences(signal)
        } catch {
          /* 已提示保存失败，读取失败时保持最后确认的设置。 */
        }
      }
    } finally {
      pending.current = false
      if (!signal.aborted) {
        setBusy(false)
        requestAnimationFrame(() => {
          if (openRef.current && document.activeElement === document.body) {
            document.getElementById('jio-output-switch-' + key)?.focus({ preventScroll: true })
          }
        })
      }
    }
  }

  const rows = [
    {
      key: 'expandReasoning',
      label: t(($) => $.outputSettings.reasoning),
      note: t(($) => $.outputSettings.reasoningNote),
    },
    {
      key: 'expandTools',
      label: t(($) => $.outputSettings.tools),
      note: t(($) => $.outputSettings.toolsNote),
    },
    {
      key: 'autoCollapse',
      label: t(($) => $.outputSettings.collapse),
      note: t(($) => $.outputSettings.collapseNote),
    },
  ] as const

  return (
    <section
      ref={panelRef}
      id="jio-output-settings"
      className={styles.panel}
      aria-labelledby={headingId}
      hidden={!open}
      inert={!open}
    >
      <header className={styles.heading}>
        <h3 id={headingId}>{t(($) => $.outputSettings.entry)}</h3>
        <p className={styles.intro}>{t(($) => $.outputSettings.intro)}</p>
      </header>
      {!shown && !loaded ? (
        <div className={styles.loading}>
          <LoadingState label={t(($) => $.outputSettings.loading)} layout="block" />
        </div>
      ) : (
        shown && (
          <fieldset
            className={styles.fields}
            disabled={busy}
            aria-label={t(($) => $.outputSettings.entry)}
            aria-busy={busy}
          >
            {rows.map(({ key, label, note }) => (
              <div key={key} className={styles.row}>
                <span className={styles.copy}>
                  <label htmlFor={'jio-output-switch-' + key}>{label}</label>
                  <span id={'jio-output-note-' + key}>{note}</span>
                </span>
                <Switch
                  id={'jio-output-switch-' + key}
                  checked={shown[key]}
                  disabled={busy}
                  aria-busy={busy}
                  aria-describedby={'jio-output-note-' + key}
                  onCheckedChange={(checked) => void save(key, checked)}
                />
              </div>
            ))}
          </fieldset>
        )
      )}
    </section>
  )
}
