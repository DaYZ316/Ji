import { useLayoutEffect, useRef } from 'react'
import styles from './SegmentedControl.module.css'

type Props = {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}

export function SegmentedControl({ label, value, options, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const previous = useRef<{ value: string; left: number } | null>(null)
  const layoutKey = options.map((option) => option.value + ':' + option.label).join('|')
  useLayoutEffect(() => {
    const node = track.current
    const indicator = thumb.current
    if (!node || !indicator) return
    let animation: Animation | undefined
    const measure = () => {
      const button = Array.from(node.querySelectorAll('button')).find(
        (item) => item.value === value,
      )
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
    observer.observe(node)
    return () => {
      observer.disconnect()
      animation?.cancel()
    }
  }, [value, layoutKey])
  return (
    <div className={styles.scroll}>
      <div className={styles.track} ref={track} role="group" aria-label={label}>
        <span className={styles.thumb} ref={thumb} aria-hidden="true" />
        {options.map((option) => (
          <button
            key={option.value}
            value={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => {
              if (option.value !== value) onChange(option.value)
            }}
            onPointerEnter={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              event.currentTarget.style.setProperty(
                '--segment-hover-x',
                event.clientX - rect.left + 'px',
              )
              event.currentTarget.style.setProperty(
                '--segment-hover-y',
                event.clientY - rect.top + 'px',
              )
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
