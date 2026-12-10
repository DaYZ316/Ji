import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useInRouterContext, useLocation } from 'react-router'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import { JioContext } from '@/shared/jio/context'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { BottomSheet } from '@/shared/ui/BottomSheet'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ExercisePreviewContent } from './ExercisePreviewContent'
import { GlossaryContext } from './GlossaryContext'
import type { GlossaryTermId } from './terms'
import styles from './Glossary.module.css'

type ActiveState =
  | { kind: 'term'; term: GlossaryTermId; anchor: HTMLElement; host: HTMLElement }
  | {
      kind: 'exercise'
      exerciseId: string
      snapshot?: ExerciseSnapshot
      anchor: HTMLElement
      host: HTMLElement
    }

type RenderedTarget =
  | { kind: 'term'; term: GlossaryTermId }
  | { kind: 'exercise'; exerciseId: string; snapshot?: ExerciseSnapshot }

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

const TERM_MAX_WIDTH = 344
const TERM_MAX_HEIGHT = 380
const EXERCISE_MAX_WIDTH = 384
const EXERCISE_MAX_HEIGHT = 460
const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 8

function applyPopoverPosition(
  panel: HTMLDivElement,
  anchor: HTMLElement,
  kind: 'term' | 'exercise',
): boolean {
  if (!anchor.isConnected) return false
  if (panel.matches && !panel.matches(':popover-open')) return true

  const rect = anchor.getBoundingClientRect()
  if (!rect.width && !rect.height) return false

  const maxWidth = kind === 'exercise' ? EXERCISE_MAX_WIDTH : TERM_MAX_WIDTH
  const maxHeight = kind === 'exercise' ? EXERCISE_MAX_HEIGHT : TERM_MAX_HEIGHT
  const width = Math.min(maxWidth, window.innerWidth - VIEWPORT_MARGIN * 2)
  const above = rect.top - 16
  const below = window.innerHeight - rect.bottom - 16
  const placeTop = below < 220 && above > below

  panel.dataset.side = placeTop ? 'top' : 'bottom'
  panel.style.setProperty('--glossary-width', `${width}px`)
  panel.style.setProperty(
    '--glossary-max-height',
    `${Math.max(140, Math.min(maxHeight, placeTop ? above : below))}px`,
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

function GlossaryRouteWatcher({ onNavigate }: { onNavigate: () => void }) {
  const { pathname, search } = useLocation()
  const onNavigateRef = useRef(onNavigate)

  useEffect(() => {
    onNavigateRef.current = onNavigate
  }, [onNavigate])

  useEffect(() => {
    onNavigateRef.current()
  }, [pathname, search])

  return null
}

/**
 * Global singleton host for clickable glossary terms and exercise quick previews.
 * Anchors a top-layer popover on desktop and opens a shared BottomSheet on mobile.
 */
export function GlossaryProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation('glossary')
  const isMobile = useIsMobile()
  const inRouter = useInRouterContext()
  const jio = useContext(JioContext)
  const baseId = useId()
  const panelId = `${baseId}-glossary-popover`
  const titleId = `${baseId}-glossary-title`
  const summaryId = `${baseId}-glossary-summary`
  const panelRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<ActiveState | null>(null)
  const [rendered, setRendered] = useState<RenderedTarget | null>(null)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)

  const open = active !== null
  const desktopOpen = open && !isMobile
  const mobileOpen = open && isMobile

  const close = useCallback(() => {
    setActive(null)
  }, [])

  const toggle = useCallback((term: GlossaryTermId, anchor: HTMLElement) => {
    const host = anchor.closest('dialog') ?? document.body
    setPortalHost(host)
    setRendered({ kind: 'term', term })
    setActive((current) => {
      if (
        current &&
        current.kind === 'term' &&
        current.anchor === anchor &&
        current.term === term
      ) {
        return null
      }
      return { kind: 'term', term, anchor, host }
    })
  }, [])

  const toggleExercise = useCallback(
    (exerciseId: string, anchor: HTMLElement, snapshot?: ExerciseSnapshot) => {
      const host = anchor.closest('dialog') ?? document.body
      setPortalHost(host)
      setRendered({ kind: 'exercise', exerciseId, snapshot })
      setActive((current) => {
        if (
          current &&
          current.kind === 'exercise' &&
          current.anchor === anchor &&
          current.exerciseId === exerciseId
        ) {
          return null
        }
        return { kind: 'exercise', exerciseId, snapshot, anchor, host }
      })
    },
    [],
  )

  const handleCloseButton = useCallback(() => {
    const anchor = active?.anchor
    close()
    if (!isMobile && anchor?.isConnected) {
      anchor.focus({ preventScroll: true })
    }
  }, [active, close, isMobile])

  const handleNavigateToDetail = useCallback(() => {
    close()
    jio?.close()
  }, [close, jio])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    if (!desktopOpen || !active) {
      if (panel.hidePopover && panel.matches?.(':popover-open')) {
        panel.hidePopover()
      }
      return
    }

    if (panel.showPopover && !panel.matches?.(':popover-open')) {
      panel.showPopover()
    }

    const anchor = active.anchor
    const kind = active.kind
    let frame = 0
    if (!applyPopoverPosition(panel, anchor, kind)) {
      frame = requestAnimationFrame(() => {
        setActive((current) => (current?.anchor === anchor ? null : current))
      })
    }

    const syncPosition = () => {
      if (!applyPopoverPosition(panel, anchor, kind)) {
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
  }, [desktopOpen, active, rendered])

  useEffect(() => {
    if (!open) return
    const onPopState = () => {
      setActive(null)
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
    }
  }, [open])

  useEffect(() => {
    if (!desktopOpen || !active) return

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

    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [desktopOpen, active])

  const entries = t(($) => $.terms, { returnObjects: true }) as Record<
    GlossaryTermId,
    GlossaryEntry
  >
  const termEntry = rendered?.kind === 'term' ? entries[rendered.term] : null
  const hostTarget =
    portalHost && portalHost.isConnected
      ? portalHost
      : typeof document !== 'undefined'
        ? document.body
        : null

  const contextValue = useMemo(
    () => ({
      activeKind: active?.kind ?? null,
      activeTerm: active?.kind === 'term' ? active.term : null,
      activeExerciseId: active?.kind === 'exercise' ? active.exerciseId : null,
      activeAnchor: active?.anchor ?? null,
      panelId,
      toggle,
      toggleExercise,
      close,
    }),
    [active, panelId, toggle, toggleExercise, close],
  )

  const content = termEntry ? (
    <>
      <header className={styles.popoverHeader}>
        <div className={styles.popoverHeading}>
          <div className={styles.popoverTitleRow}>
            <span className={styles.codeBadge}>{termEntry.code}</span>
            <h2 id={titleId} className={styles.popoverTitle}>
              {termEntry.name}
            </h2>
          </div>
          <p className={styles.popoverSubtitle}>{termEntry.subtitle}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          shape="circle"
          motion="fade"
          className={styles.closeButton}
          aria-label={t(($) => $.ui.close)}
          onClick={handleCloseButton}
        >
          <CloseIcon />
        </Button>
      </header>

      <div className={styles.divider} aria-hidden="true" />

      <p id={summaryId} className={styles.summary}>
        {termEntry.summary}
      </p>

      {termEntry.formula && (
        <div className={styles.formulaBox}>
          <span className={styles.sectionLabel}>{t(($) => $.ui.formulaLabel)}</span>
          <p className={styles.formulaText}>{termEntry.formula}</p>
        </div>
      )}

      {termEntry.scale && termEntry.scale.length > 0 && (
        <div className={styles.scaleBlock}>
          <span className={styles.sectionLabel}>{t(($) => $.ui.scaleLabel)}</span>
          <dl className={styles.scaleList}>
            {termEntry.scale.map((item) => (
              <div key={item.label} className={styles.scaleRow}>
                <dt className={styles.scaleLabel}>{item.label}</dt>
                <dd className={styles.scaleDetail}>{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  ) : rendered?.kind === 'exercise' ? (
    <ExercisePreviewContent
      key={rendered.exerciseId}
      exerciseId={rendered.exerciseId}
      snapshot={rendered.snapshot}
      titleId={titleId}
      summaryId={summaryId}
      onClose={handleCloseButton}
      onNavigateToDetail={handleNavigateToDetail}
    />
  ) : null

  const fallbackDialogLabel =
    rendered?.kind === 'exercise' ? t(($) => $.exercise.dialogLabel) : t(($) => $.ui.dialogLabel)
  const hasVisibleTitle = Boolean(termEntry || rendered?.kind === 'exercise')

  return (
    <GlossaryContext.Provider value={contextValue}>
      {inRouter && <GlossaryRouteWatcher onNavigate={close} />}
      {children}
      {isMobile ? (
        <BottomSheet
          open={mobileOpen}
          onClose={close}
          id={panelId}
          ariaLabelledBy={hasVisibleTitle ? titleId : undefined}
          ariaDescribedBy={hasVisibleTitle ? summaryId : undefined}
          ariaLabel={hasVisibleTitle ? undefined : fallbackDialogLabel}
          returnFocusTo={active?.anchor ?? null}
          bodyClassName={styles.sheetBody}
        >
          {content}
        </BottomSheet>
      ) : (
        hostTarget &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            popover="manual"
            role="dialog"
            data-kind={rendered?.kind}
            aria-labelledby={hasVisibleTitle ? titleId : undefined}
            aria-describedby={hasVisibleTitle ? summaryId : undefined}
            aria-label={hasVisibleTitle ? undefined : fallbackDialogLabel}
            aria-hidden={!desktopOpen}
            inert={!desktopOpen}
            className={styles.popover}
          >
            {content}
          </div>,
          hostTarget,
        )
      )}
    </GlossaryContext.Provider>
  )
}
