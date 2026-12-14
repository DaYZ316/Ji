import { type KeyboardEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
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

export function AiEditDialog() {
  const { t } = useTranslation('jio')
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    open,
    target,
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

  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [closing, setClosing] = useState(false)
  const [input, setInput] = useState('')
  const [composing, setComposing] = useState(false)

  const finishClose = useCallback(() => {
    setClosing(false)
    setInput('')
    closeDialog()
  }, [closeDialog])

  const beginClose = useCallback(() => {
    if (confirming || discarding) return
    if (isMobile) {
      setInput('')
      closeDialog()
      return
    }
    if (closing) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finishClose()
      return
    }
    setClosing(true)
  }, [confirming, discarding, isMobile, closing, closeDialog, finishClose])

  useEffect(() => {
    if (isMobile || !open) return
    const node = dialogRef.current
    if (!node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = prevOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open, isMobile])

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

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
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
          <div className={styles.composeFooter}>
            <Button variant="secondary" disabled={submitting} onClick={beginClose}>
              {t(($) => $.cancel)}
            </Button>
            <LoadingButton
              variant="primary"
              busy={submitting}
              busyLabel={t(($) => $.aiEdit.submitting)}
              disabled={!input.trim()}
              onClick={() => void handleSubmit()}
            >
              {t(($) => $.aiEdit.generate)}
            </LoadingButton>
          </div>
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
          <div className={styles.footerRow}>
            <Button variant="secondary" disabled={discarding} onClick={() => void discardCurrent()}>
              {t(($) => $.aiEdit.discard)}
            </Button>
            <Button variant="primary" onClick={beginClose}>
              {t(($) => $.aiEdit.hideToBackground)}
            </Button>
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
          <div className={styles.footerRow}>
            <Button
              variant="secondary"
              disabled={discarding || submitting}
              onClick={() => void discardCurrent()}
            >
              {t(($) => $.aiEdit.discard)}
            </Button>
            <LoadingButton
              variant="primary"
              busy={submitting}
              busyLabel={t(($) => $.aiEdit.regenerating)}
              onClick={() => void submitRebase()}
            >
              {t(($) => $.aiEdit.retry)}
            </LoadingButton>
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

          <div className={styles.footerRow}>
            <LoadingButton
              variant="secondary"
              busy={discarding}
              busyLabel={t(($) => $.aiEdit.discarding)}
              disabled={confirming || submitting}
              onClick={() => void discardCurrent()}
            >
              {t(($) => $.aiEdit.discard)}
            </LoadingButton>
            <LoadingButton
              variant="primary"
              busy={confirming}
              busyLabel={t(($) => $.aiEdit.confirming)}
              disabled={submitting || discarding}
              onClick={() => void confirmCurrent()}
            >
              {t(($) => $.aiEdit.confirm)}
            </LoadingButton>
          </div>
        </div>
      )}
    </div>
  )

  if (!open || typeof document === 'undefined') return null

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onClose={beginClose}
        ariaLabelledBy={titleId}
        header={headerContent}
        className={styles.mobileSheet}
        bodyClassName={styles.mobileSheetBody}
      >
        {bodyContent}
      </BottomSheet>
    )
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-closing={closing || undefined}
      aria-labelledby={titleId}
      onAnimationEnd={(event) => {
        if (event.target === dialogRef.current && closing) {
          finishClose()
        }
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) beginClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        beginClose()
      }}
    >
      {headerContent}
      {bodyContent}
    </dialog>,
    document.body,
  )
}
