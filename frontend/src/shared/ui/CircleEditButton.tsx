import { type ComponentProps, type Ref, useCallback } from 'react'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import { usePreferences } from '@/shared/lib/preferences'
import styles from './CircleEditButton.module.css'

export type CircleEditButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  size?: 'sm' | 'md'
  held?: boolean
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref) {
    ref.current = value
  }
}

/* 圆形编辑按钮：沿用个人资料页的橙色圆底扫入、悬停白/墨色橡皮与书写下划线动效。 */
export function CircleEditButton({
  size = 'md',
  held = false,
  type = 'button',
  className,
  ref,
  onPointerDown,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...props
}: CircleEditButtonProps) {
  const { theme } = usePreferences()
  const circleHover = useCircleHover(held)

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
      data-circle-hover=""
      data-touch-hover-duration={circleHover['data-touch-hover-duration']}
      data-size={size}
      data-held={held ? 'true' : undefined}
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
      <span className={styles.icon}>
        <img
          src={`/brand/ji-edit-${theme}.svg`}
          alt=""
          width={size === 'sm' ? 24 : 28}
          height={size === 'sm' ? 24 : 28}
        />
        <svg className={styles.hoverIcon} viewBox="0 0 80 80" aria-hidden="true">
          <path d="M55.4 12.7C58.2 9.6 61.7 9.1 64.6 11.8L70.5 17.5C73 19.9 73.2 23.4 70.7 26.1L64.6 32.7C65.1 28.6 63.3 26.5 61.1 24.3L54.6 18.2C52.6 16.4 53.1 15.1 55.4 12.7Z" />
        </svg>
        <svg className={styles.stroke} viewBox="0 0 80 80" aria-hidden="true">
          <path d="M10.4 70C9.8 73.2 14.5 75.1 22.3 73.5 36.2 70.8 50.7 63.4 61.5 62.5 67.5 62 71.7 64.4 72.2 68.7 70.1 65.3 65.6 65 60.8 66.4 48.6 70 36.7 76.1 23.3 77.3 14 78.2 8.7 75.7 10.4 70Z" />
        </svg>
      </span>
    </button>
  )
}
