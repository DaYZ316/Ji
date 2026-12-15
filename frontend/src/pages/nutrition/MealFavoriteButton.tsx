import { type ComponentProps, type Ref, useCallback } from 'react'
import { getLocale } from '@/shared/i18n/i18n'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import { CircleOrbitLoader } from '@/shared/ui/CircleOrbitLoader'
import styles from './MealFavoriteButton.module.css'

export type MealFavoriteButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  size?: 'sm' | 'md'
  saved?: boolean
  busy?: boolean
  busyLabel?: string
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref) {
    ref.current = value
  }
}

/* 圆形记为常吃按钮：与 CircleEditButton、CircleDeleteButton 成套，悬停扫入品牌橙圆底并点亮星芒。 */
export function MealFavoriteButton({
  size = 'md',
  saved = false,
  busy = false,
  busyLabel = '',
  disabled = false,
  type = 'button',
  className,
  ref,
  onPointerDown,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...props
}: MealFavoriteButtonProps) {
  const circleHover = useCircleHover(busy)

  const hoverRef = circleHover.ref
  const mergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hoverRef(node)
      assignRef(ref, node)
    },
    [hoverRef, ref],
  )

  return (
    <button
      {...props}
      ref={mergedRef}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      data-circle-hover=""
      data-touch-hover-duration={circleHover['data-touch-hover-duration']}
      data-size={size}
      data-saved={saved ? 'true' : undefined}
      data-busy={busy ? 'true' : undefined}
      className={`${styles.button}${className ? ' ' + className : ''}`}
      onPointerDown={(event) => {
        circleHover.onPointerDown(event)
        onPointerDown?.(event)
      }}
      onMouseEnter={(event) => {
        circleHover.onMouseEnter(event)
        onMouseEnter?.(event)
      }}
      onMouseLeave={(event) => {
        circleHover.onMouseLeave()
        onMouseLeave?.(event)
      }}
      onFocus={(event) => {
        circleHover.onFocus()
        onFocus?.(event)
      }}
      onBlur={(event) => {
        circleHover.onBlur()
        onBlur?.(event)
      }}
    >
      <CircleOrbitLoader busy={busy}>
        <svg
          className={styles.icon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <g className={styles.sparkRays}>
            <path d="M12 1.5v1.35" />
            <path d="M19.9 5.1l-1.05.9" />
            <path d="M4.1 5.1l1.05.9" />
          </g>
          <g className={styles.starStage}>
            <path
              className={styles.starBody}
              d="M12 4.25l2.32 4.7 5.18.75-3.75 3.66.89 5.16L12 16.08l-4.64 2.44.89-5.16L4.5 9.7l5.18-.75L12 4.25Z"
            />
            <path
              className={styles.starCore}
              stroke="none"
              d="M12 9.55l.72 1.73 1.73.72-1.73.72L12 14.45l-.72-1.73-1.73-.72 1.73-.72L12 9.55Z"
            />
          </g>
        </svg>
      </CircleOrbitLoader>
      {busyLabel && (
        <span className={styles.announcement} role="status" lang={getLocale()}>
          {busy ? busyLabel : ''}
        </span>
      )}
    </button>
  )
}
