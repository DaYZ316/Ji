import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useIsMobile } from '@/shared/layout/useMobileViewport'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './PageHeader.module.css'

/** 返回、标题与辅助操作分区，标题不受两侧内容宽度影响而偏向一边。 */
export function PageHeader({
  back,
  title,
  description,
  actions,
  compactMobile = false,
}: {
  back: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  compactMobile?: boolean
}) {
  const header = useReveal<HTMLElement>()
  const isMobile = useIsMobile()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const lastPointerTypeRef = useRef<string>('mouse')
  const [truncated, setTruncated] = useState(false)
  const [tooltipText, setTooltipText] = useState('')
  const [tooltipOpen, setTooltipOpen] = useState(false)

  useEffect(() => {
    const element = titleRef.current
    if (!element) return

    let active = true
    const update = () => {
      if (!active) return
      const nextTruncated =
        element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1
      const nextText = nextTruncated ? (element.textContent?.trim() ?? '') : ''
      setTruncated(nextTruncated)
      setTooltipText(nextText)
      if (!nextTruncated) setTooltipOpen(false)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    void document.fonts?.ready.then(update)

    return () => {
      active = false
      observer.disconnect()
    }
  }, [title, compactMobile, isMobile, truncated])

  useEffect(() => {
    if (!tooltipOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && titleRef.current?.contains(event.target)) return
      setTooltipOpen(false)
    }
    const handleScroll = () => setTooltipOpen(false)

    document.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [tooltipOpen])

  const showTooltip = truncated && tooltipText.length > 0

  const heading = (
    <h1
      ref={titleRef}
      data-truncated={showTooltip || undefined}
      tabIndex={showTooltip ? 0 : undefined}
      onPointerDown={
        showTooltip
          ? (event) => {
              lastPointerTypeRef.current = event.pointerType
              if (isMobile || event.pointerType !== 'mouse') {
                event.preventDefault()
              }
            }
          : undefined
      }
      onClick={
        showTooltip
          ? (event) => {
              if (!isMobile && lastPointerTypeRef.current === 'mouse') return
              event.preventDefault()
              setTooltipOpen((open) => !open)
            }
          : undefined
      }
    >
      {title}
    </h1>
  )

  return (
    <header
      ref={header}
      className={styles.header}
      data-actions={!!actions || undefined}
      data-compact-mobile={compactMobile || undefined}
    >
      <div className={styles.back}>{back}</div>
      <div className={styles.title}>
        {showTooltip ? (
          <Tooltip
            content={tooltipText}
            side="bottom"
            open={tooltipOpen}
            onOpenChange={(nextOpen) => {
              if (isMobile || lastPointerTypeRef.current !== 'mouse') {
                if (!nextOpen) setTooltipOpen(false)
                return
              }
              setTooltipOpen(nextOpen)
            }}
          >
            {heading}
          </Tooltip>
        ) : (
          heading
        )}
        {description && <p>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
