import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import styles from './ExerciseGuide.module.css'

/** Ji App 风格动作教学图标：双页图鉴轮廓配品牌橙书签。 */
function GuideIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g className={styles.pose}>
        <g className={styles.pageLeft}>
          <path
            d="M4.5 9.2c3.2-1.3 7.6-1.1 11.5 1.3v14c-3.9-2.2-8.3-2.4-11.5-1.1V9.2Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.cueLines}
            d="M8.3 14h4.1M8.3 18h3.1"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.pageRight}>
          <path
            d="M27.5 9.2c-3.2-1.3-7.6-1.1-11.5 1.3v14c3.9-2.2 8.3-2.4 11.5-1.1V9.2Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.accent}
            d="M19.9 8.5h4.4v8.4l-2.2-1.7-2.2 1.7V8.5Z"
            fill="currentColor"
          />
        </g>
      </g>
    </svg>
  )
}

/** 动作模块右上角的教学开关按钮。 */
export function ExerciseGuideButton({
  buttonRef,
  expanded,
  controlsId,
  label,
  tooltip,
  className,
  onClick,
}: {
  buttonRef?: Ref<HTMLButtonElement>
  expanded: boolean
  controlsId: string
  label: string
  tooltip: string
  className?: string
  onClick: () => void
}) {
  return (
    <Tooltip content={tooltip}>
      <Button
        ref={buttonRef}
        shape="circle"
        size="sm"
        variant={expanded ? 'accent' : 'secondary'}
        className={`${styles.button}${className ? ' ' + className : ''}`}
        aria-expanded={expanded}
        aria-controls={controlsId}
        aria-label={label}
        data-guide-open={expanded || undefined}
        onClick={onClick}
      >
        <GuideIcon />
      </Button>
    </Tooltip>
  )
}

/** 以触发按钮中心为圆心圆形扩散、直接覆盖原动作模块的教学面板。 */
export function ExerciseGuideOverlay({
  id,
  open,
  getTrigger,
  title,
  exerciseTitle,
  summary,
  headingId,
  className,
  closeLabel,
  onClose,
  children,
}: {
  id: string
  open: boolean
  getTrigger: () => HTMLButtonElement | null
  title: string
  exerciseTitle: string
  summary?: string
  headingId: string
  className?: string
  closeLabel?: string
  onClose?: () => void
  children: ReactNode
}) {
  const overlayRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const getTriggerRef = useRef(getTrigger)

  useLayoutEffect(() => {
    getTriggerRef.current = getTrigger
  })

  const syncOverlayGeometry = useCallback(() => {
    const overlay = overlayRef.current
    const content = contentRef.current
    const card = overlay?.offsetParent instanceof HTMLElement ? overlay.offsetParent : null
    if (!overlay || !card) return

    cardRef.current = card
    const cardRect = card.getBoundingClientRect()
    const trigger = getTriggerRef.current()

    let originX = Math.max(0, Math.round(cardRect.width - 36))
    let originY = 36
    if (trigger) {
      const triggerRect = trigger.getBoundingClientRect()
      if (triggerRect.width > 0 && cardRect.width > 0) {
        const contentStyle = content ? getComputedStyle(content) : null
        const padTop = contentStyle ? Number.parseFloat(contentStyle.paddingTop) || 0 : 0
        const padRight = contentStyle ? Number.parseFloat(contentStyle.paddingRight) || 0 : 0
        const triggerTop = triggerRect.top - cardRect.top
        const headPadTop = Math.max(0, Math.round(triggerTop - padTop))
        const buttonHeight = Math.ceil(triggerRect.height)
        const buttonClearance = Math.max(
          0,
          Math.ceil(cardRect.right - triggerRect.left - padRight + 16),
        )
        overlay.style.setProperty('--guide-head-pad-top', `${headPadTop}px`)
        overlay.style.setProperty('--guide-button-height', `${buttonHeight}px`)
        overlay.style.setProperty('--guide-button-clearance', `${buttonClearance}px`)
        originX = Math.round(triggerRect.left + triggerRect.width / 2 - cardRect.left)
        originY = Math.round(triggerRect.top + triggerRect.height / 2 - cardRect.top)
      }
    }

    const contentHeight = content ? content.scrollHeight : 0
    card.style.setProperty('--guide-card-min-height', open ? `${contentHeight}px` : '0px')

    const targetHeight = open ? Math.max(cardRect.height, contentHeight) : cardRect.height
    const maxDx = Math.max(Math.abs(originX), Math.abs(cardRect.width - originX))
    const maxDy = Math.max(Math.abs(originY), Math.abs(targetHeight - originY))
    const radius = Math.ceil(Math.hypot(maxDx, maxDy)) + 8

    overlay.style.setProperty('--guide-origin-x', `${originX}px`)
    overlay.style.setProperty('--guide-origin-y', `${originY}px`)
    overlay.style.setProperty('--guide-radius', `${radius}px`)
  }, [open])

  useLayoutEffect(() => {
    syncOverlayGeometry()
    if (!open) return

    const content = contentRef.current
    const card = cardRef.current
    if (!content && !card) return

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncOverlayGeometry) : null
    if (content) observer?.observe(content)
    if (card) observer?.observe(card)
    window.addEventListener('resize', syncOverlayGeometry)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', syncOverlayGeometry)
    }
  }, [open, syncOverlayGeometry])

  useEffect(() => {
    return () => {
      cardRef.current?.style.setProperty('--guide-card-min-height', '0px')
    }
  }, [])

  return (
    <section
      ref={overlayRef}
      id={id}
      className={`${styles.overlay}${className ? ' ' + className : ''}`}
      data-open={open || undefined}
      aria-labelledby={headingId}
      aria-hidden={!open || undefined}
      inert={!open}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && onClose) {
          event.stopPropagation()
          onClose()
          getTriggerRef.current()?.focus({ preventScroll: true })
        }
      }}
    >
      <div ref={contentRef} className={styles.overlayInner}>
        <header className={styles.overlayHead}>
          <div className={styles.overlayTitleGroup}>
            <span className={styles.overlayEyebrow}>{title}</span>
            <h3 id={headingId} className={styles.overlayTitle}>
              {exerciseTitle}
            </h3>
          </div>
          {summary && <span className={styles.overlaySummary}>{summary}</span>}
        </header>
        <div className={styles.overlayBody}>{children}</div>
        {onClose && closeLabel && (
          <footer className={styles.overlayFooter}>
            <Button
              variant="secondary"
              size="sm"
              width="compact"
              onClick={() => {
                onClose()
                getTriggerRef.current()?.focus({ preventScroll: true })
              }}
            >
              {closeLabel}
            </Button>
          </footer>
        )}
      </div>
    </section>
  )
}
