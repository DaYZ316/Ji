import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { JioIcon } from '@/shared/jio/JioIcon'
import { JioMarkdown } from '@/shared/jio/JioMarkdown'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { BottomSheet } from '@/shared/ui/BottomSheet'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { ErrorText } from '@/shared/ui/ErrorText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import { useAiEdit } from './context'
import { AiEditDiffView } from './AiEditDiffView'
import styles from './AiEditDialog.module.css'

const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 10
const COMPOSE_MAX_WIDTH = 360
const CONVERSATION_MAX_WIDTH = 456
const POPOVER_MAX_HEIGHT = 540

function clamp(value: number, min: number, max: number) {
  if (max < min) return min
  return Math.max(min, Math.min(value, max))
}

function applyAiEditPopoverPosition(
  panel: HTMLDivElement,
  anchor: HTMLElement | null,
  hasConversation: boolean,
  dragPosRef: { current: { left: number; top: number } | null },
  lastPosRef: { current: { left: number; top: number } | null },
  lastHeightRef: { current: number },
): boolean {
  if (panel.matches && !panel.matches(':popover-open')) return true

  const vw = window.innerWidth
  const vh = window.innerHeight
  const targetWidth = hasConversation ? CONVERSATION_MAX_WIDTH : COMPOSE_MAX_WIDTH
  const width = Math.min(targetWidth, vw - VIEWPORT_MARGIN * 2)
  const maxHeight = Math.max(240, Math.min(POPOVER_MAX_HEIGHT, vh - VIEWPORT_MARGIN * 2))

  panel.style.setProperty('--ai-edit-width', `${width}px`)
  panel.style.setProperty('--ai-edit-max-height', `${maxHeight}px`)

  const panelRect = panel.getBoundingClientRect()
  const panelH = Math.min(maxHeight, panelRect.height || 120)

  if (!dragPosRef.current && !anchor?.isConnected && lastPosRef.current) {
    dragPosRef.current = lastPosRef.current
  }

  if (dragPosRef.current) {
    const prevHeight = lastHeightRef.current
    const adjustedTop =
      prevHeight > 0 && panelH > prevHeight
        ? dragPosRef.current.top - (panelH - prevHeight)
        : dragPosRef.current.top
    const left = clamp(dragPosRef.current.left, VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN)
    const top = clamp(adjustedTop, VIEWPORT_MARGIN, vh - panelH - VIEWPORT_MARGIN)
    dragPosRef.current = { left, top }
    lastPosRef.current = { left, top }
    lastHeightRef.current = panelH
    panel.style.setProperty('--ai-edit-left', `${Math.round(left)}px`)
    panel.style.setProperty('--ai-edit-top', `${Math.round(top)}px`)
    return true
  }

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

  lastPosRef.current = { left, top }
  lastHeightRef.current = panelH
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
    stopping,
    adjustToken,
    staleConflict,
    error,
    closeDialog,
    submitInstruction,
    submitRefine,
    submitRebase,
    confirmCurrent,
    discardCurrent,
    stopCurrent,
  } = useAiEdit()

  const baseId = useId()
  const panelId = `${baseId}-ai-edit-popover`
  const panelRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const conversationRef = useRef<HTMLDivElement>(null)
  const dragPosRef = useRef<{ left: number; top: number } | null>(null)
  const lastPosRef = useRef<{ left: number; top: number } | null>(null)
  const lastHeightRef = useRef(0)
  const prevAnchorRef = useRef<HTMLElement | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)
  const lastHandledAdjustTokenRef = useRef(0)
  const morphTimerRef = useRef<number | null>(null)
  const [input, setInput] = useState('')
  const [optimisticInstruction, setOptimisticInstruction] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)
  const [refiningProposalId, setRefiningProposalId] = useState<string | null>(null)
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)
  const [pendingStop, setPendingStop] = useState(false)

  const desktopOpen = open && !isMobile
  const hasConversation = Boolean(
    loadingProposal || proposal || optimisticInstruction || error || staleConflict,
  )
  const prevHasConversationRef = useRef(hasConversation)
  const isReady = proposal?.status === 'READY' && !submitting
  const isFailed = proposal?.status === 'FAILED' && !submitting
  const isSettled = isReady || isFailed
  const isRefining = Boolean(isSettled && proposal && refiningProposalId === proposal.id)
  const showComposer = !isSettled || isRefining

  const clearMorphTimer = useCallback(() => {
    if (morphTimerRef.current !== null) {
      window.clearTimeout(morphTimerRef.current)
      morphTimerRef.current = null
    }
  }, [])

  const focusAndSelectTextarea = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const node = textareaRef.current
        if (!node) return
        node.focus({ preventScroll: true })
        node.setSelectionRange(0, node.value.length)
      })
    })
  }, [])

  const beginClose = useCallback(() => {
    if (confirming || discarding || stopping || confirmDiscardOpen) return
    setInput('')
    setOptimisticInstruction(null)
    setRefiningProposalId(null)
    setConfirmDiscardOpen(false)
    setPendingStop(false)
    closeDialog()
  }, [confirming, discarding, stopping, confirmDiscardOpen, closeDialog])

  const handleRequestDiscard = useCallback(() => {
    if (confirming || discarding || stopping) return
    setConfirmDiscardOpen(true)
  }, [confirming, discarding, stopping])

  const handleConfirmDiscard = useCallback(() => {
    if (confirming || discarding || stopping) return
    void discardCurrent().finally(() => {
      setConfirmDiscardOpen(false)
      setRefiningProposalId(null)
    })
  }, [confirming, discarding, stopping, discardCurrent])

  const handleCancelRefine = useCallback(() => {
    if (submitting || confirming || discarding || stopping) return
    setRefiningProposalId(null)
    setInput('')
  }, [submitting, confirming, discarding, stopping])

  // Focus the compose textarea right after the floating mini-window opens.
  useEffect(() => {
    if (!open || proposal || loadingProposal) return
    const frame = requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [open, proposal, loadingProposal])

  // Prefill the latest instruction when opened from notifications via "Adjust & Retry".
  useEffect(() => {
    if (!open || !proposal || loadingProposal) return
    if (adjustToken <= lastHandledAdjustTokenRef.current) return
    const frame = requestAnimationFrame(() => {
      lastHandledAdjustTokenRef.current = adjustToken
      const latestInstruction = proposal.turns.at(-1)?.instruction ?? ''
      setRefiningProposalId(proposal.id)
      setInput(latestInstruction)
      requestAnimationFrame(() => {
        const node = textareaRef.current
        if (!node) return
        node.focus({ preventScroll: true })
        node.setSelectionRange(0, node.value.length)
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [open, proposal, loadingProposal, adjustToken])

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
      clearMorphTimer()
    }
  }, [clearMorphTimer])

  // Manage desktop top-layer popover lifecycle, smart viewport-clamped positioning, and drag persistence.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    if (prevAnchorRef.current !== anchorEl) {
      prevAnchorRef.current = anchorEl
      dragPosRef.current = null
      lastPosRef.current = null
      lastHeightRef.current = 0
    }

    if (!desktopOpen) {
      dragCleanupRef.current?.()
      dragPosRef.current = null
      lastPosRef.current = null
      lastHeightRef.current = 0
      clearMorphTimer()
      delete panel.dataset.morphing
      prevHasConversationRef.current = hasConversation
      if (panel.hidePopover && panel.matches?.(':popover-open')) {
        panel.hidePopover()
      }
      return
    }

    if (panel.showPopover && !panel.matches?.(':popover-open')) {
      panel.showPopover()
    }

    if (prevHasConversationRef.current !== hasConversation) {
      prevHasConversationRef.current = hasConversation
      if (panel.dataset.dragging !== 'true') {
        panel.dataset.morphing = 'true'
        clearMorphTimer()
        morphTimerRef.current = window.setTimeout(() => {
          delete panel.dataset.morphing
          morphTimerRef.current = null
        }, 380)
      }
    }

    const syncPosition = () => {
      applyAiEditPopoverPosition(
        panel,
        anchorEl,
        hasConversation,
        dragPosRef,
        lastPosRef,
        lastHeightRef,
      )
    }

    const onViewportChange = () => {
      clearMorphTimer()
      delete panel.dataset.morphing
      syncPosition()
    }

    syncPosition()
    const observer = new ResizeObserver(syncPosition)
    observer.observe(panel)
    if (anchorEl?.isConnected) {
      observer.observe(anchorEl)
    }
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [
    desktopOpen,
    anchorEl,
    hasConversation,
    showComposer,
    isRefining,
    proposal?.status,
    proposal?.turnCount,
    optimisticInstruction,
    error,
    staleConflict,
    clearMorphTimer,
  ])

  // Keep outside clicks open; only Escape dismisses the desktop floating mini-window (or exits refine mode).
  useEffect(() => {
    if (!desktopOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (submitting || confirming || discarding || stopping || confirmDiscardOpen) return
      event.preventDefault()
      event.stopPropagation()
      if (isRefining) {
        handleCancelRefine()
        return
      }
      beginClose()
      if (anchorEl?.isConnected) {
        anchorEl.focus({ preventScroll: true })
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [
    desktopOpen,
    anchorEl,
    submitting,
    confirming,
    discarding,
    stopping,
    confirmDiscardOpen,
    isRefining,
    handleCancelRefine,
    beginClose,
  ])

  const handleDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !panelRef.current) return
    if (event.target instanceof Element && event.target.closest('button')) return
    event.preventDefault()
    dragCleanupRef.current?.()

    const handle = event.currentTarget
    const panel = panelRef.current
    const rect = panel.getBoundingClientRect()
    const startX = event.clientX
    const startY = event.clientY
    const startLeft = rect.left
    const startTop = rect.top
    const width = rect.width
    const height = rect.height
    const pointerId = event.pointerId

    clearMorphTimer()
    delete panel.dataset.morphing
    panel.dataset.dragging = 'true'
    dragPosRef.current = { left: startLeft, top: startTop }
    lastHeightRef.current = height

    try {
      handle.setPointerCapture(pointerId)
    } catch {
      // Ignore synthetic events without an active pointer.
    }

    const onMove = (moveEvent: PointerEvent) => {
      const nextLeft = Math.round(
        clamp(
          startLeft + (moveEvent.clientX - startX),
          VIEWPORT_MARGIN,
          window.innerWidth - width - VIEWPORT_MARGIN,
        ),
      )
      const nextTop = Math.round(
        clamp(
          startTop + (moveEvent.clientY - startY),
          VIEWPORT_MARGIN,
          window.innerHeight - height - VIEWPORT_MARGIN,
        ),
      )
      dragPosRef.current = { left: nextLeft, top: nextTop }
      panel.style.setProperty('--ai-edit-left', `${nextLeft}px`)
      panel.style.setProperty('--ai-edit-top', `${nextTop}px`)
    }

    const finish = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      delete panel.dataset.dragging
      try {
        if (handle.hasPointerCapture?.(pointerId)) {
          handle.releasePointerCapture(pointerId)
        }
      } catch {
        // Ignore if already released.
      }
      if (dragCleanupRef.current === finish) {
        dragCleanupRef.current = null
      }
    }

    dragCleanupRef.current = finish
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }

  const currentLocationPath = location.pathname + location.search + location.hash
  const showJumpLink = Boolean(
    proposal?.routePath &&
    proposal.routePath !== currentLocationPath &&
    proposal.routePath !== location.pathname,
  )

  const isGenerating = proposal?.status === 'GENERATING'
  const reachedMaxTurns = Boolean(
    proposal && !isGenerating && proposal.turnCount >= proposal.maxTurns,
  )
  const rawPrefix = !proposal ? (target?.instructionPrefix ?? '') : ''
  const activePrefix = rawPrefix.trim() ? rawPrefix : ''
  const textareaMaxLength = Math.max(100, 500 - activePrefix.length)
  const textareaDisabled =
    confirming || discarding || stopping || (loadingProposal && !proposal) || reachedMaxTurns
  const canSend = !textareaDisabled && !submitting && !isGenerating && Boolean(input.trim())
  const isStopMode = isGenerating || submitting || Boolean(optimisticInstruction)

  const handleSubmit = useCallback(async () => {
    const trimmed = input.trim()
    if (!trimmed || textareaDisabled || submitting || isGenerating) return
    const optimisticText =
      activePrefix && !trimmed.startsWith(activePrefix) ? `${activePrefix}${trimmed}` : trimmed
    setPendingStop(false)
    setOptimisticInstruction(optimisticText)
    setInput('')
    const ok = proposal ? await submitRefine(trimmed) : await submitInstruction(trimmed)
    if (ok) {
      setOptimisticInstruction(null)
      setRefiningProposalId(null)
    } else {
      setOptimisticInstruction(null)
      setInput(trimmed)
    }
  }, [
    input,
    textareaDisabled,
    submitting,
    isGenerating,
    activePrefix,
    proposal,
    submitRefine,
    submitInstruction,
  ])

  const handleStop = useCallback(async () => {
    if (!proposal || proposal.status !== 'GENERATING' || stopping || confirming || discarding) {
      return
    }
    const rawInterrupted = proposal.turns.at(-1)?.instruction ?? optimisticInstruction ?? ''
    const result = await stopCurrent()
    setOptimisticInstruction(null)
    if (!result?.stopped) return
    if (result.proposal?.status === 'READY' || result.proposal?.status === 'FAILED') {
      setRefiningProposalId(result.proposal.id)
    } else {
      setRefiningProposalId(null)
    }
    const storedPrefix = target?.instructionPrefix ?? ''
    const interruptedInstruction =
      !result.proposal && storedPrefix.trim() && rawInterrupted.startsWith(storedPrefix)
        ? rawInterrupted.slice(storedPrefix.length)
        : rawInterrupted
    if (!input.trim() && interruptedInstruction) {
      setInput(interruptedInstruction)
      focusAndSelectTextarea()
    } else {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          textareaRef.current?.focus({ preventScroll: true })
        })
      })
    }
  }, [
    proposal,
    stopping,
    confirming,
    discarding,
    optimisticInstruction,
    stopCurrent,
    target?.instructionPrefix,
    input,
    focusAndSelectTextarea,
  ])

  const handleStopAction = useCallback(() => {
    if (stopping || confirming || discarding) return
    if (proposal?.status === 'GENERATING') {
      void handleStop()
    } else if (submitting || optimisticInstruction) {
      setPendingStop(true)
    }
  }, [
    stopping,
    confirming,
    discarding,
    proposal?.status,
    submitting,
    optimisticInstruction,
    handleStop,
  ])

  // Fulfill queued stop click once the initial create/refine POST settles into GENERATING.
  useEffect(() => {
    if (!pendingStop) return
    if (!open) {
      const frame = requestAnimationFrame(() => setPendingStop(false))
      return () => cancelAnimationFrame(frame)
    }
    if (!submitting && proposal?.status === 'GENERATING') {
      const frame = requestAnimationFrame(() => {
        setPendingStop(false)
        void handleStop()
      })
      return () => cancelAnimationFrame(frame)
    }
    if (!submitting && !optimisticInstruction && proposal?.status !== 'GENERATING') {
      const frame = requestAnimationFrame(() => setPendingStop(false))
      return () => cancelAnimationFrame(frame)
    }
  }, [pendingStop, open, submitting, proposal?.status, optimisticInstruction, handleStop])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || composing || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    void handleSubmit()
  }

  const turns = proposal?.turns ?? []
  const appendOptimistic = Boolean(
    optimisticInstruction && turns.at(-1)?.instruction !== optimisticInstruction,
  )
  const displayTurns = appendOptimistic
    ? [
        ...turns.map((turn) => ({ ...turn, optimistic: false })),
        {
          turn: turns.length + 1,
          instruction: optimisticInstruction ?? '',
          summary: '',
          optimistic: true,
        },
      ]
    : turns.map((turn) => ({ ...turn, optimistic: false }))

  useEffect(() => {
    const node = conversationRef.current
    if (!node || !hasConversation) return
    node.scrollTop = node.scrollHeight
  }, [
    hasConversation,
    displayTurns.length,
    proposal?.status,
    proposal?.summary,
    isRefining,
    error,
    staleConflict,
  ])

  const errorBanner =
    staleConflict || error ? (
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
            variant="primary"
            size="sm"
            busy={submitting}
            busyLabel={t(($) => $.aiEdit.regenerating)}
            onClick={() => void submitRebase()}
          >
            {t(($) => $.aiEdit.rebaseAction)}
          </LoadingButton>
        )}
      </div>
    ) : null

  const renderWorkingIndicator = (label: string) => (
    <div className={styles.workingRow} role="status" aria-live="polite">
      <svg className={styles.workingSpinner} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle
          cx="8"
          cy="8"
          r="5.5"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.6"
        />
        <path
          d="M8 2.5a5.5 5.5 0 0 1 5.5 5.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className={styles.workingText}>{label}</span>
    </div>
  )

  const conversationContent = hasConversation ? (
    <div ref={conversationRef} className={styles.conversation}>
      {loadingProposal && !proposal && renderWorkingIndicator(t(($) => $.aiEdit.loading))}

      {displayTurns.map((turn, index) => {
        const isLast = index === displayTurns.length - 1
        const replyText =
          turn.summary || (isLast && proposal?.status === 'READY' ? proposal.summary : '')
        const isGeneratingTurn =
          isLast && (turn.optimistic || submitting || proposal?.status === 'GENERATING')
        const isFailedTurn =
          isLast && !turn.optimistic && !submitting && proposal?.status === 'FAILED'
        const isReadyTurn =
          isLast && !turn.optimistic && !submitting && proposal?.status === 'READY'

        const renderTurnActions = (
          activeProposal: NonNullable<typeof proposal>,
          primaryAction: ReactNode,
        ) => (
          <div
            className={styles.actionsReveal}
            data-open={!isRefining ? 'true' : 'false'}
            aria-hidden={isRefining || undefined}
            inert={isRefining}
          >
            <div className={styles.actionsRevealInner}>
              <div className={styles.turnActions}>
                {showJumpLink && (
                  <TextButton
                    size="sm"
                    tone="brand"
                    onClick={() => void navigate(activeProposal.routePath)}
                  >
                    <span>{t(($) => $.aiEdit.goToTarget)}</span>
                    <ArrowIcon direction="up-right" />
                  </TextButton>
                )}
                <LoadingButton
                  variant="secondary"
                  size="sm"
                  busy={discarding}
                  busyLabel={t(($) => $.aiEdit.discarding)}
                  disabled={confirming || submitting}
                  onClick={handleRequestDiscard}
                >
                  {t(($) => $.aiEdit.discard)}
                </LoadingButton>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={
                    submitting ||
                    confirming ||
                    discarding ||
                    activeProposal.turnCount >= activeProposal.maxTurns
                  }
                  onClick={() => {
                    const latestInstruction = activeProposal.turns.at(-1)?.instruction ?? ''
                    setRefiningProposalId(activeProposal.id)
                    setInput(latestInstruction)
                    focusAndSelectTextarea()
                  }}
                >
                  {t(($) => $.aiEdit.adjustRetry)}
                </Button>
                {primaryAction}
              </div>
            </div>
          </div>
        )

        return (
          <div className={styles.turnGroup} key={turn.turn}>
            <div className={styles.userMessage}>
              <p className={styles.userBubble}>{turn.instruction}</p>
            </div>

            <div className={styles.assistantTurn}>
              {replyText && <JioMarkdown text={replyText} compact />}

              {isGeneratingTurn && renderWorkingIndicator(t(($) => $.aiEdit.generating))}

              {isFailedTurn && proposal && (
                <>
                  <div className={styles.failedDeck}>
                    <div className={styles.failedSheet}>
                      <div className={styles.failedHead}>
                        <span className={styles.failedIcon} aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 8v5" />
                            <circle cx="12" cy="16.5" r="0.6" fill="currentColor" stroke="none" />
                          </svg>
                        </span>
                        <p className={styles.failedTitle}>{t(($) => $.aiEdit.failedTitle)}</p>
                      </div>
                      <p className={styles.failedReason}>{t(($) => $.aiEdit.failedFallback)}</p>
                    </div>
                  </div>
                  {renderTurnActions(
                    proposal,
                    <LoadingButton
                      variant="primary"
                      size="sm"
                      busy={submitting}
                      busyLabel={t(($) => $.aiEdit.regenerating)}
                      disabled={discarding || confirming}
                      onClick={() => void submitRebase()}
                    >
                      {t(($) => $.aiEdit.retry)}
                    </LoadingButton>,
                  )}
                </>
              )}

              {isReadyTurn && proposal && (
                <>
                  <AiEditDiffView diffs={proposal.diffs} />
                  {renderTurnActions(
                    proposal,
                    <LoadingButton
                      variant="primary"
                      size="sm"
                      busy={confirming}
                      busyLabel={t(($) => $.aiEdit.confirming)}
                      disabled={submitting || discarding}
                      onClick={() => void confirmCurrent()}
                    >
                      {t(($) => $.aiEdit.confirm)}
                    </LoadingButton>,
                  )}
                </>
              )}
            </div>
          </div>
        )
      })}

      {errorBanner}
    </div>
  ) : null

  const composerPlaceholder = hasConversation
    ? t(($) => $.aiEdit.refinePlaceholder)
    : target?.scopeLabel
      ? t(($) => $.aiEdit.scopedPlaceholder, { scope: target.scopeLabel })
      : t(($) => $.aiEdit.inputPlaceholder)

  const composerContent = (
    <div
      className={styles.composerReveal}
      data-open={showComposer ? 'true' : 'false'}
      data-has-conversation={hasConversation ? 'true' : undefined}
      aria-hidden={!showComposer || undefined}
      inert={!showComposer}
    >
      <div className={styles.composerRevealInner}>
        {!hasConversation && target?.scopeLabel && (
          <div className={styles.scopeRow}>
            <span className={styles.scopePill}>
              <JioIcon state="idle" className={styles.scopeIcon} />
              <span className={styles.scopeText}>{target.scopeLabel}</span>
            </span>
          </div>
        )}
        <div className={styles.minimalComposer}>
          <textarea
            ref={textareaRef}
            className={styles.minimalTextarea}
            rows={2}
            maxLength={textareaMaxLength}
            value={input}
            disabled={textareaDisabled}
            placeholder={composerPlaceholder}
            aria-label={composerPlaceholder}
            onChange={(event) => setInput(event.target.value)}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            onKeyDown={handleKeyDown}
          />
          <div className={styles.minimalActions}>
            {isRefining ? (
              <Button
                type="button"
                className={`${styles.composerAction} ${styles.minimalTopAction} ${styles.chromeButton}`}
                variant="ghost"
                shape="circle"
                size="sm"
                aria-label={t(($) => $.aiEdit.back)}
                disabled={submitting || confirming || discarding || stopping}
                onClick={handleCancelRefine}
              >
                <JioActionIcon name="back" />
              </Button>
            ) : !hasConversation ? (
              <Button
                type="button"
                className={`${styles.minimalTopAction} ${styles.chromeButton}`}
                variant="ghost"
                shape="circle"
                size="sm"
                aria-label={t(($) => $.close)}
                disabled={confirming || discarding || stopping}
                onClick={beginClose}
              >
                <CloseIcon />
              </Button>
            ) : null}
            <Button
              type="button"
              className={styles.composerAction}
              variant="primary"
              shape="circle"
              size="sm"
              disabled={isStopMode ? stopping || pendingStop || confirming || discarding : !canSend}
              aria-busy={isStopMode && (stopping || pendingStop) ? true : undefined}
              aria-label={isStopMode ? t(($) => $.stop) : t(($) => $.send)}
              onClick={() => {
                if (isStopMode) {
                  handleStopAction()
                } else {
                  void handleSubmit()
                }
              }}
            >
              <span className={styles.actionIconStack} aria-hidden="true">
                <span
                  className={styles.actionIconSlot}
                  data-visible={!isStopMode ? 'true' : 'false'}
                >
                  <JioActionIcon name="send" />
                </span>
                <span
                  className={styles.actionIconSlot}
                  data-visible={isStopMode ? 'true' : 'false'}
                >
                  <JioActionIcon name="stop" />
                </span>
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )

  const discardConfirmDialog = (
    <ConfirmDialog
      open={confirmDiscardOpen}
      title={t(($) => $.aiEdit.discardConfirmTitle)}
      description={t(($) => $.aiEdit.discardConfirmDescription)}
      confirmLabel={t(($) => $.aiEdit.discard)}
      busyLabel={t(($) => $.aiEdit.discarding)}
      intent="danger"
      busy={discarding}
      onCancel={() => setConfirmDiscardOpen(false)}
      onConfirm={handleConfirmDiscard}
    />
  )

  if (typeof document === 'undefined') return null

  if (isMobile) {
    if (!open && !confirmDiscardOpen) return null
    return (
      <>
        {open && (
          <BottomSheet
            open={open}
            onClose={beginClose}
            ariaLabel={t(($) => $.aiEdit.title)}
            returnFocusTo={anchorEl}
            showHandle={false}
            header={
              hasConversation ? (
                <div className={styles.mobileTopBar}>
                  <Button
                    type="button"
                    className={styles.chromeButton}
                    variant="ghost"
                    shape="circle"
                    size="sm"
                    aria-label={t(($) => $.close)}
                    disabled={confirming || discarding || stopping}
                    onClick={beginClose}
                  >
                    <CloseIcon />
                  </Button>
                </div>
              ) : undefined
            }
            className={styles.mobileSheet}
            bodyClassName={styles.mobileSheetBody}
          >
            {conversationContent}
            {composerContent}
          </BottomSheet>
        )}
        {discardConfirmDialog}
      </>
    )
  }

  const hostTarget = (anchorEl?.isConnected ? anchorEl.closest('dialog') : null) ?? document.body

  return (
    <>
      {createPortal(
        <div
          ref={panelRef}
          id={panelId}
          popover="manual"
          role="dialog"
          data-ai-edit-popover="true"
          data-has-conversation={hasConversation ? 'true' : undefined}
          aria-label={t(($) => $.aiEdit.title)}
          aria-hidden={!desktopOpen}
          inert={!desktopOpen}
          className={styles.popover}
        >
          <div
            className={styles.popoverTopBar}
            data-has-close={hasConversation ? 'true' : undefined}
            data-ai-edit-drag="true"
            aria-hidden={!hasConversation || undefined}
            onPointerDown={handleDragStart}
          >
            <span className={styles.dragPill} aria-hidden="true" />
            {hasConversation && (
              <Button
                type="button"
                className={`${styles.topCloseButton} ${styles.chromeButton}`}
                variant="ghost"
                shape="circle"
                size="sm"
                aria-label={t(($) => $.close)}
                disabled={confirming || discarding || stopping}
                onClick={beginClose}
              >
                <CloseIcon />
              </Button>
            )}
          </div>
          {conversationContent}
          {composerContent}
        </div>,
        hostTarget,
      )}
      {discardConfirmDialog}
    </>
  )
}
