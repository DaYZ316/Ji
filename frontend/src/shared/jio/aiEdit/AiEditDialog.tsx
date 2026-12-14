import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { JioIcon } from '@/shared/jio/JioIcon'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { BottomSheet } from '@/shared/ui/BottomSheet'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ErrorText } from '@/shared/ui/ErrorText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { TextButton } from '@/shared/ui/TextButton'
import { useAiEdit } from './context'
import { AiEditDiffView } from './AiEditDiffView'
import styles from './AiEditDialog.module.css'

const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 10
const COMPOSE_MAX_WIDTH = 392
const REVIEW_MAX_WIDTH = 468
const POPOVER_MAX_HEIGHT = 540

function clamp(value: number, min: number, max: number) {
  if (max < min) return min
  return Math.max(min, Math.min(value, max))
}

function applyAiEditPopoverPosition(
  panel: HTMLDivElement,
  anchor: HTMLElement | null,
  hasDiff: boolean,
): boolean {
  if (panel.matches && !panel.matches(':popover-open')) return true

  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(hasDiff ? REVIEW_MAX_WIDTH : COMPOSE_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2)
  const maxHeight = Math.max(240, Math.min(POPOVER_MAX_HEIGHT, vh - VIEWPORT_MARGIN * 2))

  panel.style.setProperty('--ai-edit-width', `${width}px`)
  panel.style.setProperty('--ai-edit-max-height', `${maxHeight}px`)

  const panelRect = panel.getBoundingClientRect()
  const panelH = Math.min(maxHeight, panelRect.height || 320)

  let side: 'left' | 'right' | 'top' | 'bottom' = 'bottom'
  let left = clamp(vw - width - 24, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN)
  let top = clamp(84, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
  let originX = Math.max(24, width - 24)
  let originY = 0

  if (anchor?.isConnected) {
    const rect = anchor.getBoundingClientRect()
    if (rect.width > 0 || rect.height > 0) {
      const anchorCenterX = rect.left + rect.width / 2
      const anchorCenterY = rect.top + rect.height / 2
      const isTopRightHeader = rect.top < 96 && rect.right > vw - 180

      if (isTopRightHeader) {
        side = 'bottom'
        left = clamp(rect.right - width, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN)
        top = clamp(rect.bottom + ANCHOR_GAP, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
        originX = clamp(anchorCenterX - left, 24, width - 24)
        originY = 0
      } else {
        const spaceLeft = rect.left - ANCHOR_GAP - VIEWPORT_MARGIN
        const spaceRight = vw - rect.right - ANCHOR_GAP - VIEWPORT_MARGIN

        if (anchorCenterX > vw * 0.52 && spaceLeft >= width) {
          side = 'left'
          left = rect.left - width - ANCHOR_GAP
          top = clamp(rect.top - 12, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
          originX = width
          originY = clamp(anchorCenterY - top, 24, Math.max(24, panelH - 24))
        } else if (spaceRight >= width) {
          side = 'right'
          left = rect.right + ANCHOR_GAP
          top = clamp(rect.top - 12, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
          originX = 0
          originY = clamp(anchorCenterY - top, 24, Math.max(24, panelH - 24))
        } else if (spaceLeft >= width) {
          side = 'left'
          left = rect.left - width - ANCHOR_GAP
          top = clamp(rect.top - 12, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
          originX = width
          originY = clamp(anchorCenterY - top, 24, Math.max(24, panelH - 24))
        } else {
          const placeBottom =
            vh - rect.bottom - ANCHOR_GAP - VIEWPORT_MARGIN >= panelH ||
            vh - rect.bottom >= rect.top
          if (placeBottom) {
            side = 'bottom'
            top = clamp(rect.bottom + ANCHOR_GAP, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
            originY = 0
          } else {
            side = 'top'
            top = clamp(
              rect.top - panelH - ANCHOR_GAP,
              VIEWPORT_MARGIN,
              vh - panelH - VIEWPORT_MARGIN,
            )
            originY = panelH
          }
          left = clamp(anchorCenterX - width / 2, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN)
          originX = clamp(anchorCenterX - left, 24, width - 24)
        }
      }
    }
  }

  panel.dataset.side = side
  panel.style.setProperty('--ai-edit-left', `${Math.round(left)}px`)
  panel.style.setProperty('--ai-edit-top', `${Math.round(top)}px`)
  panel.style.setProperty('--ai-edit-origin-x', `${Math.round(originX)}px`)
  panel.style.setProperty('--ai-edit-origin-y', `${Math.round(originY)}px`)
  return true
}

export function AiEditDialog() {
  const { t } = useTranslation('jio')
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    open,
    target,
    anchorEl,
    proposal,
    loadingProposal,
    submitting,
    confirming,
    discarding,
    staleConflict,
    error,
    closeDialog,
    submitInstruction,
    submitRefine,
    submitRebase,
    confirmCurrent,
    discardCurrent,
  } = useAiEdit()

  const baseId = useId()
  const panelId = `${baseId}-ai-edit-popover`
  const titleId = `${baseId}-ai-edit-title`
  const panelRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const prevPathnameRef = useRef(location.pathname)
  const [input, setInput] = useState('')
  const [composing, setComposing] = useState(false)

  const desktopOpen = open && !isMobile

  const beginClose = useCallback(() => {
    if (confirming || discarding) return
    setInput('')
    closeDialog()
  }, [confirming, discarding, closeDialog])

  // Close the temporary mini-window on route changes; any pending edit moves cleanly to Notifications.
  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname
      if (open) {
        const frame = requestAnimationFrame(() => {
          setInput('')
          closeDialog()
        })
        return () => cancelAnimationFrame(frame)
      }
    }
    return undefined
  }, [location.pathname, open, closeDialog])

  // Focus the compose textarea right after the floating mini-window opens.
  useEffect(() => {
    if (!open || proposal || loadingProposal) return
    const frame = requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [open, proposal, loadingProposal])

  const hasDiffView = Boolean(proposal?.status === 'READY' && proposal.diffs.length > 0)

  // Manage desktop top-layer popover lifecycle and smart viewport-clamped positioning.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    if (!desktopOpen) {
      if (panel.hidePopover && panel.matches?.(':popover-open')) {
        panel.hidePopover()
      }
      return
    }

    if (panel.showPopover && !panel.matches?.(':popover-open')) {
      panel.showPopover()
    }

    const syncPosition = () => {
      applyAiEditPopoverPosition(panel, anchorEl, hasDiffView)
    }

    syncPosition()
    const observer = new ResizeObserver(syncPosition)
    observer.observe(panel)
    if (anchorEl?.isConnected) {
      observer.observe(anchorEl)
    }
    window.addEventListener('resize', syncPosition)
    window.addEventListener('scroll', syncPosition, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', syncPosition)
      window.removeEventListener('scroll', syncPosition, true)
    }
  }, [
    desktopOpen,
    anchorEl,
    hasDiffView,
    proposal?.status,
    proposal?.turnCount,
    error,
    staleConflict,
  ])

  // Dismiss desktop floating mini-window on outside click or Escape.
  useEffect(() => {
    if (!desktopOpen) return

    const onPointerDown = (event: PointerEvent) => {
      if (confirming || discarding || submitting) return
      const targetNode = event.target
      if (!(targetNode instanceof Node)) return
      if (panelRef.current?.contains(targetNode)) return
      if (anchorEl?.isConnected && anchorEl.contains(targetNode)) return
      if (targetNode instanceof Element) {
        if (
          targetNode.closest(
            '[data-scrollbar-overlay], [data-radix-popper-content-wrapper], [data-edit-split-tray], [data-glossary-popover]',
          )
        ) {
          return
        }
      }
      beginClose()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (confirming || discarding) return
      event.preventDefault()
      event.stopPropagation()
      beginClose()
      if (anchorEl?.isConnected) {
        anchorEl.focus({ preventScroll: true })
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [desktopOpen, anchorEl, confirming, discarding, submitting, beginClose])

  const activeTargetType = proposal?.targetType ?? target?.targetType
  const activeTargetName = proposal?.targetName ?? target?.targetName ?? ''
  const targetTypeLabel = activeTargetType ? t(($) => $.aiEdit.targets[activeTargetType]) : ''

  const quickPrompts = useMemo<readonly string[]>(() => {
    if (!activeTargetType) return []
    return t(($) => $.aiEdit.quickPrompts[activeTargetType], {
      returnObjects: true,
    })
  }, [activeTargetType, t])

  const currentLocationPath = location.pathname + location.search + location.hash
  const showJumpLink = Boolean(
    proposal?.routePath &&
    proposal.routePath !== currentLocationPath &&
    proposal.routePath !== location.pathname,
  )

  const handleSubmit = useCallback(async () => {
    const trimmed = input.trim()
    if (!trimmed || submitting || confirming || discarding) return
    const ok = proposal ? await submitRefine(trimmed) : await submitInstruction(trimmed)
    if (ok) setInput('')
  }, [input, submitting, confirming, discarding, proposal, submitRefine, submitInstruction])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || composing || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    void handleSubmit()
  }

  const headerContent = (
    <div className={styles.header}>
      <div className={styles.headerIdentity}>
        <JioIcon
          state={proposal?.status === 'GENERATING' || submitting ? 'thinking' : 'idle'}
          className={styles.jioMark}
        />
        <div className={styles.headerTitles}>
          <div className={styles.titleRow}>
            <h2 id={titleId} className={styles.title}>
              {t(($) => $.aiEdit.title)}
            </h2>
            {targetTypeLabel && <span className={styles.typePill}>{targetTypeLabel}</span>}
          </div>
          {activeTargetName && <p className={styles.targetName}>{activeTargetName}</p>}
        </div>
      </div>
      <div className={styles.headerActions}>
        {showJumpLink && proposal && (
          <TextButton
            size="sm"
            tone="brand"
            onClick={() => {
              const route = proposal.routePath
              setInput('')
              closeDialog()
              void navigate(route)
            }}
          >
            <span>{t(($) => $.aiEdit.goToTarget)}</span>
            <ArrowIcon direction="up-right" />
          </TextButton>
        )}
        <Button
          variant="ghost"
          shape="circle"
          size="sm"
          aria-label={t(($) => $.close)}
          disabled={confirming || discarding}
          onClick={beginClose}
        >
          <CloseIcon />
        </Button>
      </div>
    </div>
  )

  const bodyContent = (
    <div className={styles.body}>
      <p className={styles.ephemeralHint}>{t(($) => $.aiEdit.ephemeralHint)}</p>

      {(staleConflict || error) && (
        <div className={styles.errorBanner} role="alert">
          <p>
            {staleConflict ? (
              t(($) => $.aiEdit.staleNotice)
            ) : error ? (
              <ErrorText error={error} />
            ) : null}
          </p>
          {staleConflict && proposal && (
            <LoadingButton
              variant="secondary"
              size="sm"
              busy={submitting}
              busyLabel={t(($) => $.aiEdit.regenerating)}
              onClick={() => void submitRebase()}
            >
              {t(($) => $.aiEdit.rebaseAction)}
            </LoadingButton>
          )}
        </div>
      )}

      {loadingProposal && !proposal ? (
        <div className={styles.centerState}>
          <LoadingState label={t(($) => $.aiEdit.loading)} layout="block" />
        </div>
      ) : !proposal ? (
        <div className={styles.composeSection}>
          {quickPrompts.length > 0 && (
            <div className={styles.promptChips}>
              {quickPrompts.map((chip) => (
                <button
                  type="button"
                  key={chip}
                  className={styles.promptChip}
                  disabled={submitting}
                  onClick={() => setInput(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={textareaRef}
            className={styles.textarea}
            rows={2}
            maxLength={500}
            value={input}
            disabled={submitting}
            placeholder={t(($) => $.aiEdit.inputPlaceholder)}
            aria-label={t(($) => $.aiEdit.inputPlaceholder)}
            onChange={(event) => setInput(event.target.value)}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            onKeyDown={handleKeyDown}
          />
        </div>
      ) : proposal.status === 'GENERATING' ? (
        <div className={styles.generatingBox}>
          <LoadingState label={t(($) => $.aiEdit.generating)} layout="block" />
          <p className={styles.generatingSub}>{t(($) => $.aiEdit.leaveHint)}</p>
          <div className={styles.turnsList}>
            {proposal.turns.map((turn) => (
              <div className={styles.turnChip} key={turn.turn}>
                <span className={styles.turnIndex}>#{turn.turn}</span>
                <span className={styles.turnText}>{turn.instruction}</span>
              </div>
            ))}
          </div>
        </div>
      ) : proposal.status === 'FAILED' ? (
        <div className={styles.failedBox}>
          <p className={styles.failedTitle}>{t(($) => $.aiEdit.failedTitle)}</p>
          <p className={styles.failedReason}>{t(($) => $.aiEdit.failedFallback)}</p>
          <div className={styles.turnsList}>
            {proposal.turns.map((turn) => (
              <div className={styles.turnChip} key={turn.turn}>
                <span className={styles.turnIndex}>#{turn.turn}</span>
                <span className={styles.turnText}>{turn.instruction}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.reviewSection}>
          {proposal.summary && (
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>{t(($) => $.aiEdit.summaryLabel)}</span>
              <p className={styles.summaryText}>{proposal.summary}</p>
            </div>
          )}

          <AiEditDiffView diffs={proposal.diffs} />

          {proposal.turns.length > 0 && (
            <div className={styles.turnsSection}>
              <div className={styles.turnsHeader}>
                <span>
                  {t(($) => $.aiEdit.turnsCounter, {
                    current: proposal.turnCount,
                    max: proposal.maxTurns,
                  })}
                </span>
              </div>
              <div className={styles.turnsList}>
                {proposal.turns.map((turn) => (
                  <div className={styles.turnChip} key={turn.turn}>
                    <span className={styles.turnIndex}>#{turn.turn}</span>
                    <span className={styles.turnText}>{turn.instruction}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {proposal.turnCount < proposal.maxTurns && (
            <div className={styles.refineBox}>
              <textarea
                className={styles.textarea}
                rows={2}
                maxLength={500}
                value={input}
                disabled={submitting || confirming || discarding}
                placeholder={t(($) => $.aiEdit.refinePlaceholder)}
                aria-label={t(($) => $.aiEdit.refinePlaceholder)}
                onChange={(event) => setInput(event.target.value)}
                onCompositionStart={() => setComposing(true)}
                onCompositionEnd={() => setComposing(false)}
                onKeyDown={handleKeyDown}
              />
              <LoadingButton
                variant="secondary"
                size="sm"
                width="compact"
                busy={submitting}
                busyLabel={t(($) => $.aiEdit.submitting)}
                disabled={!input.trim() || confirming || discarding}
                onClick={() => void handleSubmit()}
              >
                {t(($) => $.aiEdit.refineAction)}
              </LoadingButton>
            </div>
          )}
        </div>
      )}
    </div>
  )

  const footerContent =
    loadingProposal && !proposal ? null : !proposal ? (
      <div className={styles.footer}>
        <Button variant="secondary" size="sm" disabled={submitting} onClick={beginClose}>
          {t(($) => $.cancel)}
        </Button>
        <LoadingButton
          variant="primary"
          size="sm"
          busy={submitting}
          busyLabel={t(($) => $.aiEdit.submitting)}
          disabled={!input.trim()}
          onClick={() => void handleSubmit()}
        >
          {t(($) => $.aiEdit.generate)}
        </LoadingButton>
      </div>
    ) : proposal.status === 'GENERATING' ? (
      <div className={styles.footer}>
        <Button
          variant="secondary"
          size="sm"
          disabled={discarding}
          onClick={() => void discardCurrent()}
        >
          {t(($) => $.aiEdit.discard)}
        </Button>
        <Button variant="primary" size="sm" onClick={beginClose}>
          {t(($) => $.aiEdit.hideToBackground)}
        </Button>
      </div>
    ) : proposal.status === 'FAILED' ? (
      <div className={styles.footer}>
        <Button
          variant="secondary"
          size="sm"
          disabled={discarding || submitting}
          onClick={() => void discardCurrent()}
        >
          {t(($) => $.aiEdit.discard)}
        </Button>
        <LoadingButton
          variant="primary"
          size="sm"
          busy={submitting}
          busyLabel={t(($) => $.aiEdit.regenerating)}
          onClick={() => void submitRebase()}
        >
          {t(($) => $.aiEdit.retry)}
        </LoadingButton>
      </div>
    ) : (
      <div className={styles.footer}>
        <LoadingButton
          variant="secondary"
          size="sm"
          busy={discarding}
          busyLabel={t(($) => $.aiEdit.discarding)}
          disabled={confirming || submitting}
          onClick={() => void discardCurrent()}
        >
          {t(($) => $.aiEdit.discard)}
        </LoadingButton>
        <LoadingButton
          variant="primary"
          size="sm"
          busy={confirming}
          busyLabel={t(($) => $.aiEdit.confirming)}
          disabled={submitting || discarding}
          onClick={() => void confirmCurrent()}
        >
          {t(($) => $.aiEdit.confirm)}
        </LoadingButton>
      </div>
    )

  if (typeof document === 'undefined') return null

  if (isMobile) {
    if (!open) return null
    return (
      <BottomSheet
        open={open}
        onClose={beginClose}
        ariaLabelledBy={titleId}
        returnFocusTo={anchorEl}
        header={headerContent}
        className={styles.mobileSheet}
        bodyClassName={styles.mobileSheetBody}
      >
        {bodyContent}
        {footerContent}
      </BottomSheet>
    )
  }

  const hostTarget = (anchorEl?.isConnected ? anchorEl.closest('dialog') : null) ?? document.body

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      popover="manual"
      role="dialog"
      data-ai-edit-popover="true"
      aria-labelledby={titleId}
      aria-hidden={!desktopOpen}
      inert={!desktopOpen}
      className={styles.popover}
    >
      {headerContent}
      {bodyContent}
      {footerContent}
    </div>,
    hostTarget,
  )
}
