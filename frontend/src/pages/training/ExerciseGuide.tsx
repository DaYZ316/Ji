import { useCallback, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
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

/** 以触发按钮为圆心进行圆形扩散展开/收拢的动作教学容器。 */
export function ExerciseGuideReveal({
  id,
  open,
  getTrigger,
  title,
  summary,
  headingId,
  className,
  cardExpanded,
  children,
}: {
  id: string
  open: boolean
  getTrigger: () => HTMLButtonElement | null
  title: string
  summary?: string
  headingId: string
  className?: string
  cardExpanded?: boolean
  children: ReactNode
}) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const getTriggerRef = useRef(getTrigger)
  getTriggerRef.current = getTrigger

  const syncCircleGeometry = useCallback(() => {
    const surface = surfaceRef.current
    if (!surface) return

    const width = surface.offsetWidth
    const height = surface.offsetHeight
    const surfaceRect = surface.getBoundingClientRect()
    const trigger = getTriggerRef.current()

    let originX = Math.max(0, width - 20)
    if (trigger) {
      const triggerRect = trigger.getBoundingClientRect()
      if (triggerRect.width > 0 && surfaceRect.width > 0) {
        originX = Math.round(triggerRect.left + triggerRect.width / 2 - surfaceRect.left)
      }
    }

    const maxDx = Math.max(Math.abs(originX), Math.abs(width - originX))
    const radius = Math.ceil(Math.hypot(maxDx, height)) + 8

    surface.style.setProperty('--guide-origin-x', `${originX}px`)
    surface.style.setProperty('--guide-origin-y', '0px')
    surface.style.setProperty('--guide-radius', `${radius}px`)
  }, [])

  useLayoutEffect(() => {
    syncCircleGeometry()
    if (!open) return

    const surface = surfaceRef.current
    if (!surface) return

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCircleGeometry) : null
    observer?.observe(surface)
    window.addEventListener('resize', syncCircleGeometry)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', syncCircleGeometry)
    }
  }, [open, syncCircleGeometry])

  return (
    <div
      id={id}
      className={`${styles.reveal}${className ? ' ' + className : ''}`}
      data-open={open || undefined}
      data-card-expanded={cardExpanded || undefined}
      aria-hidden={!open || undefined}
      inert={!open}
    >
      <div className={styles.revealClip}>
        <section ref={surfaceRef} className={styles.surface} aria-labelledby={headingId}>
          <header className={styles.surfaceHead}>
            <h3 id={headingId} className={styles.surfaceTitle}>
              {title}
            </h3>
            {summary && <span className={styles.surfaceSummary}>{summary}</span>}
          </header>
          <div className={styles.surfaceBody}>{children}</div>
        </section>
      </div>
    </div>
  )
}
