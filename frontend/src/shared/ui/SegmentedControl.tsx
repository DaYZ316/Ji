import { type ReactNode, useLayoutEffect, useRef } from 'react'
import styles from './SegmentedControl.module.css'

type Props = {
  label: string
  value: string
  options: readonly { value: string; label: string; icon?: ReactNode }[]
  onChange: (value: string) => void
}

export function SegmentedControl({ label, value, options, onChange }: Props) {
  const scroll = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const previous = useRef<{ value: string; left: number } | null>(null)
  const compactMotion = useRef<{ value: string; animation?: Animation } | null>(null)
  const layoutKey = options.map((option) => option.value + ':' + option.label).join('|')
  const canCompact = options.length > 1 && options.every((option) => option.icon != null)
  useLayoutEffect(() => () => compactMotion.current?.animation?.cancel(), [])
  useLayoutEffect(() => {
    const viewport = scroll.current
    const node = track.current
    const indicator = thumb.current
    if (!viewport || !node || !indicator) return
    const buttons = Array.from(node.querySelectorAll('button'))
    const labels = Array.from(node.querySelectorAll<HTMLElement>('[data-segment-label]'))
    const activeIndex = buttons.findIndex((item) => item.value === value)
    const button = buttons[activeIndex]
    const compactColumns = buttons
      .map((_, index) =>
        index === activeIndex ? 'var(--segment-active-width)' : 'var(--segment-icon-button-width)',
      )
      .join(' ')
    let animation: Animation | undefined
    const measure = () => {
      if (!viewport.clientWidth) return
      const lastCompact = compactMotion.current
      let compact = false
      let from: Pick<CSSStyleDeclaration, 'transform' | 'clipPath'> | undefined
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
        compact = !!button && fullWidth > viewport.clientWidth
        if (compact) {
          if (
            lastCompact &&
            lastCompact.value !== value &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ) {
            const { transform, clipPath } = getComputedStyle(indicator)
            from = { transform, clipPath }
          }
          node.style.setProperty('--segment-widest-label', widestLabel + 'px')
          node.style.setProperty('--segment-inactive-count', String(buttons.length - 1))
          node.style.setProperty('--segment-active-index', String(activeIndex))
          node.style.setProperty('--segment-columns', compactColumns)
        }
      } else {
        viewport.style.removeProperty('--segment-natural-width')
      }
      node.toggleAttribute('data-compact', compact)
      if (compact) {
        animation?.cancel()
        previous.current = null
        if (lastCompact?.value !== value) {
          // Keep the in-flight offset until the replacement animation can take over.
          lastCompact?.animation?.cancel()
          let next: Animation | undefined
          if (from) {
            const { transform, clipPath } = getComputedStyle(indicator)
            const timing = getComputedStyle(node)
            next = indicator.animate(
              [
                from,
                { clipPath: 'inset(0 22% round var(--radius-button))', offset: 0.45 },
                { transform, clipPath },
              ],
              {
                duration: parseFloat(timing.getPropertyValue('--motion-move')) || 300,
                easing: timing.getPropertyValue('--ease-out').trim() || 'ease-out',
              },
            )
          }
          compactMotion.current = { value, animation: next }
        }
        return
      }
      lastCompact?.animation?.cancel()
      compactMotion.current = null
      if (!button) return
      const left = button.offsetLeft
      const width = button.offsetWidth
      indicator.style.setProperty('--segment-left', left + 'px')
      indicator.style.setProperty('--segment-width', width + 'px')
      const old = previous.current
      if (
        old &&
        old.value !== value &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        animation?.cancel()
        animation = indicator.animate(
          [
            { transform: 'translateX(' + old.left + 'px)', clipPath: 'inset(0 round 999px)' },
            {
              transform: 'translateX(' + old.left + 'px)',
              clipPath: 'inset(calc(100% - 5px) 33.333% 2px round 999px)',
              offset: 0.33,
            },
            {
              transform: 'translateX(' + left + 'px)',
              clipPath: 'inset(calc(100% - 5px) 33.333% 2px round 999px)',
              offset: 0.67,
            },
            { transform: 'translateX(' + left + 'px)', clipPath: 'inset(0 round 999px)' },
          ],
          {
            duration: 600,
            easing: getComputedStyle(node).getPropertyValue('--ease-out').trim() || 'ease-out',
          },
        )
      }
      previous.current = { value, left }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(node)
    if (canCompact) labels.forEach((label) => observer.observe(label))
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [value, layoutKey, canCompact])
  return (
    <div className={styles.scroll} ref={scroll}>
      <div className={styles.track} ref={track} role="group" aria-label={label}>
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
