import { useLayoutEffect, useRef } from 'react'
import styles from './HomeSegment.module.css'

export type HomeSegmentOption<T extends string = string> = {
  value: T
  label: string
}

export function HomeSegment<T extends string>({
  label,
  value,
  options,
  onChange,
  surface = 'surface',
  size = 'sm',
  className,
}: {
  label: string
  value: T
  options: readonly HomeSegmentOption<T>[]
  onChange: (value: T) => void
  surface?: 'surface' | 'subtle'
  size?: 'sm' | 'md'
  className?: string
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLSpanElement>(null)
  const readyRef = useRef(false)
  const layoutKey = options.map((option) => `${option.value}:${option.label}`).join('|')

  useLayoutEffect(() => {
    const track = trackRef.current
    const thumb = thumbRef.current
    if (!track || !thumb) return

    let rafId = 0

    const measure = () => {
      const buttons = Array.from(track.querySelectorAll<HTMLButtonElement>('button'))
      const activeButton = buttons.find((item) => item.dataset.value === value)
      if (!activeButton) return
      thumb.style.setProperty('--seg-left', `${activeButton.offsetLeft}px`)
      thumb.style.setProperty('--seg-width', `${activeButton.offsetWidth}px`)
      if (!readyRef.current) {
        readyRef.current = true
        rafId = window.requestAnimationFrame(() => {
          track.dataset.ready = 'true'
        })
      }
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    track.querySelectorAll('button').forEach((btn) => observer.observe(btn))

    return () => {
      observer.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [value, layoutKey])

  return (
    <div
      className={`${styles.scroll}${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={label}
    >
      <div ref={trackRef} className={styles.track} data-surface={surface} data-size={size}>
        <span ref={thumbRef} className={styles.thumb} aria-hidden="true" />
        {options.map((option) => {
          const active = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              data-value={option.value}
              className={styles.option}
              aria-pressed={active}
              onClick={() => {
                if (!active) onChange(option.value)
              }}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
