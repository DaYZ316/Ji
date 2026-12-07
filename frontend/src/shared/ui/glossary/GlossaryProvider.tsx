import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { GlossaryContext } from './GlossaryContext'
import type { GlossaryTermId } from './terms'
import styles from './Glossary.module.css'

type ActiveState = {
  term: GlossaryTermId
  anchor: HTMLElement
  host: HTMLElement
}

type GlossaryScaleItem = {
  readonly label: string
  readonly detail: string
}

type GlossaryEntry = {
  readonly code: string
  readonly name: string
  readonly subtitle: string
  readonly summary: string
  readonly formula?: string
  readonly scale?: readonly GlossaryScaleItem[]
}

const MOBILE_BREAKPOINT = 640
const DESKTOP_MAX_WIDTH = 344
const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 8

function applyPopoverPosition(panel: HTMLDivElement, anchor: HTMLElement): boolean {
  if (!anchor.isConnected) return false
  if (panel.matches && !panel.matches(':popover-open')) return true

  const isMobile = window.innerWidth < MOBILE_BREAKPOINT
  if (isMobile) {
    panel.dataset.layout = 'sheet'
    delete panel.dataset.side
    panel.style.removeProperty('--glossary-top')
    panel.style.removeProperty('--glossary-left')
    panel.style.removeProperty('--glossary-width')
    panel.style.removeProperty('--glossary-max-height')
    return true
  }

  const rect = anchor.getBoundingClientRect()
  if (!rect.width && !rect.height) return false

  panel.dataset.layout = 'anchored'
  const width = Math.min(DESKTOP_MAX_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2)
  const above = rect.top - 16
  const below = window.innerHeight - rect.bottom - 16
  const placeTop = below < 220 && above > below

  panel.dataset.side = placeTop ? 'top' : 'bottom'
  panel.style.setProperty('--glossary-width', `${width}px`)
  panel.style.setProperty(
    '--glossary-max-height',
    `${Math.max(140, Math.min(380, placeTop ? above : below))}px`,
  )

  const rawLeft = rect.left + rect.width / 2 - width / 2
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(rawLeft, window.innerWidth - width - VIEWPORT_MARGIN),
  )
  panel.style.setProperty('--glossary-left', `${left}px`)

  const height = panel.getBoundingClientRect().height
  const topOffset = placeTop
    ? Math.max(VIEWPORT_MARGIN, rect.top - height - ANCHOR_GAP)
    : Math.min(window.innerHeight - height - VIEWPORT_MARGIN, rect.bottom + ANCHOR_GAP)
  panel.style.setProperty('--glossary-top', `${Math.max(VIEWPORT_MARGIN, topOffset)}px`)
  return true
}

/**
 * Global singleton top-layer popover host for clickable glossary terms.
 * Anchors to the active term on desktop and drops to a bottom sheet on narrow screens.
 */
export function GlossaryProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation('glossary')
  const baseId = useId()
  const panelId = `${baseId}-glossary-popover`
  const titleId = `${baseId}-glossary-title`
  const summaryId = `${baseId}-glossary-summary`
  const panelRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<ActiveState | null>(null)
  const [renderedTerm, setRenderedTerm] = useState<GlossaryTermId | null>(null)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)

  const open = active !== null

  const close = useCallback(() => {
    setActive(null)
  }, [])

  const toggle = useCallback((term: GlossaryTermId, anchor: HTMLElement) => {
    const host = anchor.closest('dialog') ?? document.body
    setPortalHost(host)
    setRenderedTerm(term)
    setActive((current) => {
      if (current && current.anchor === anchor && current.term === term) {
        return null
      }
      return { term, anchor, host }
    })
  }, [])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    if (!open || !active) {
      if (panel.hidePopover && panel.matches?.(':popover-open')) {
        panel.hidePopover()
      }
      return
    }

    if (panel.showPopover && !panel.matches?.(':popover-open')) {
      panel.showPopover()
    }

    const anchor = active.anchor
    let frame = 0
    if (!applyPopoverPosition(panel, anchor)) {
      frame = requestAnimationFrame(() => {
        setActive((current) => (current?.anchor === anchor ? null : current))
      })
    }

    const syncPosition = () => {
      if (!applyPopoverPosition(panel, anchor)) {
        setActive((current) => (current?.anchor === anchor ? null : current))
      }
    }

    const observer = new ResizeObserver(syncPosition)
    observer.observe(anchor)
    observer.observe(panel)
    window.addEventListener('resize', syncPosition)
    window.addEventListener('scroll', syncPosition, true)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', syncPosition)
      window.removeEventListener('scroll', syncPosition, true)
    }
  }, [open, active, renderedTerm])

  useEffect(() => {
    if (!open || !active) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (
        target instanceof Node &&
        !active.anchor.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setActive(null)
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      const anchor = active.anchor
      setActive(null)
      if (anchor.isConnected) {
        anchor.focus({ preventScroll: true })
      }
    }

    const onPopState = () => {
      setActive(null)
    }

    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('popstate', onPopState)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('popstate', onPopState)
    }
  }, [open, active])

  const entries = t(($) => $.terms, { returnObjects: true }) as Record<
    GlossaryTermId,
    GlossaryEntry
  >
  const entry = renderedTerm ? entries[renderedTerm] : null
  const hostTarget =
    portalHost && portalHost.isConnected
      ? portalHost
      : typeof document !== 'undefined'
        ? document.body
        : null

  const contextValue = useMemo(
    () => ({
      activeTerm: active?.term ?? null,
      activeAnchor: active?.anchor ?? null,
      panelId,
      toggle,
      close,
    }),
    [active, panelId, toggle, close],
  )

  return (
    <GlossaryContext.Provider value={contextValue}>
      {children}
      {hostTarget &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            popover="manual"
            role="dialog"
            aria-labelledby={entry ? titleId : undefined}
            aria-describedby={entry ? summaryId : undefined}
            aria-label={entry ? undefined : t(($) => $.ui.dialogLabel)}
            aria-hidden={!open}
            inert={!open}
            className={styles.popover}
          >
            {entry && (
              <>
                <header className={styles.popoverHeader}>
                  <div className={styles.popoverHeading}>
                    <div className={styles.popoverTitleRow}>
                      <span className={styles.codeBadge}>{entry.code}</span>
                      <h2 id={titleId} className={styles.popoverTitle}>
                        {entry.name}
                      </h2>
                    </div>
                    <p className={styles.popoverSubtitle}>{entry.subtitle}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    shape="circle"
                    motion="fade"
                    className={styles.closeButton}
                    aria-label={t(($) => $.ui.close)}
                    onClick={() => {
                      const anchor = active?.anchor
                      close()
                      if (anchor?.isConnected) {
                        anchor.focus({ preventScroll: true })
                      }
                    }}
                  >
                    <CloseIcon />
                  </Button>
                </header>

                <div className={styles.divider} aria-hidden="true" />

                <p id={summaryId} className={styles.summary}>
                  {entry.summary}
                </p>

                {entry.formula && (
                  <div className={styles.formulaBox}>
                    <span className={styles.sectionLabel}>{t(($) => $.ui.formulaLabel)}</span>
                    <p className={styles.formulaText}>{entry.formula}</p>
                  </div>
                )}

                {entry.scale && entry.scale.length > 0 && (
                  <div className={styles.scaleBlock}>
                    <span className={styles.sectionLabel}>{t(($) => $.ui.scaleLabel)}</span>
                    <dl className={styles.scaleList}>
                      {entry.scale.map((item) => (
                        <div key={item.label} className={styles.scaleRow}>
                          <dt className={styles.scaleLabel}>{item.label}</dt>
                          <dd className={styles.scaleDetail}>{item.detail}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </>
            )}
          </div>,
          hostTarget,
        )}
    </GlossaryContext.Provider>
  )
}
