import { type ReactNode, useLayoutEffect, useRef } from 'react'
import styles from './SegmentedControl.module.css'

type Props = {
  label: string
  value: string
  options: readonly { value: string; label: string; icon?: ReactNode }[]
  onChange: (value: string) => void
  variant?: 'navigation' | 'option'
}

export function SegmentedControl({
  label,
  value,
  options,
  onChange,
  variant = 'navigation',
}: Props) {
  const scroll = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const previous = useRef<{ value: string; left: number; width: number } | null>(null)
  const thumbAnimation = useRef<Animation | null>(null)
  const layoutKey = options.map((option) => option.value + ':' + option.label).join('|')
  const canCompact = options.length > 1 && options.every((option) => option.icon != null)
  useLayoutEffect(() => () => thumbAnimation.current?.cancel(), [])

  useLayoutEffect(() => {
    const viewport = scroll.current
    const node = track.current
    const indicator = thumb.current
    if (!viewport || !node || !indicator) return
    const buttons = Array.from(node.querySelectorAll('button'))
    const labels = Array.from(node.querySelectorAll<HTMLElement>('[data-segment-label]'))
    const measure = () => {
      if (!viewport.clientWidth) return
      if (canCompact) {
        // Measure the full layout from the labels even while some are visually hidden.
        const padding = parseFloat(getComputedStyle(node).getPropertyValue('--segment-padding'))
        const widestLabel = Math.max(...labels.map((label) => label.offsetWidth))
        const fullWidth = buttons.length * (widestLabel + 2 * padding)
        // Keep the natural width independent of the compact layout in flex and grid parents.
        viewport.style.setProperty(
          '--segment-natural-width',
          `max(var(--segment-min-width), ${fullWidth}px)`,
        )
        node.toggleAttribute('data-compact', fullWidth > viewport.clientWidth)
      } else {
        viewport.style.removeProperty('--segment-natural-width')
        node.removeAttribute('data-compact')
      }
      const button = buttons.find((item) => item.value === value)
      if (!button) return
      const left = button.offsetLeft
      const width = button.offsetWidth
      const old = previous.current
      if (old?.value === value && old.left === left && old.width === width) return

      const shouldAnimate =
        old && old.value !== value && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // Read the current frame before cancelling an interrupted animation.
      const rendered = shouldAnimate ? getComputedStyle(indicator) : null
      const fullClip = 'inset(0 round 999px)'
      const from = rendered && {
        transform: rendered.transform,
        width: rendered.width,
        clipPath: rendered.clipPath === 'none' ? fullClip : rendered.clipPath,
      }
      thumbAnimation.current?.cancel()
      thumbAnimation.current = null
      indicator.style.setProperty('--segment-left', left + 'px')
      indicator.style.setProperty('--segment-width', width + 'px')
      previous.current = { value, left, width }
      if (!from) return

      const to = {
        transform: 'translateX(' + left + 'px)',
        width: width + 'px',
        clipPath: fullClip,
      }
      const lineClip = 'inset(calc(100% - 5px) 33.333% 2px round 999px)'
      const compact = node.hasAttribute('data-compact')
      const timing = getComputedStyle(node)
      thumbAnimation.current = indicator.animate(
        compact
          ? [from, to]
          : [
              from,
              { ...from, clipPath: lineClip, offset: 0.33 },
              { ...to, clipPath: lineClip, offset: 0.67 },
              to,
            ],
        {
          duration: compact ? parseFloat(timing.getPropertyValue('--motion-move')) || 300 : 600,
          easing: timing.getPropertyValue('--ease-out').trim() || 'ease-out',
        },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(node)
    if (canCompact) labels.forEach((label) => observer.observe(label))
    return () => observer.disconnect()
  }, [value, layoutKey, canCompact])
  return (
    <div className={styles.scroll} ref={scroll}>
      <div
        className={styles.track}
        ref={track}
        role="group"
        aria-label={label}
        data-variant={variant}
      >
        <span className={styles.thumb} ref={thumb} aria-hidden="true" />
        {options.map((option) => (
          <button
            key={option.value}
            value={option.value}
            type="button"
            aria-label={option.label}
            aria-pressed={option.value === value}
            onClick={() => {
              if (option.value !== value) onChange(option.value)
            }}
          >
            <span className={styles.label} data-segment-label="">
              {option.label}
            </span>
            {option.icon != null && (
              <span className={styles.icon} aria-hidden="true">
                {option.icon}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
