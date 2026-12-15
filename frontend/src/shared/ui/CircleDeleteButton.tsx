import { type ComponentProps, type Ref, useCallback } from 'react'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import { TrashIcon } from './TrashIcon'
import styles from './CircleDeleteButton.module.css'

export type CircleDeleteButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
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

/* 圆形删除按钮：与 CircleEditButton 成对，悬停与确认态扫入危险红圆底并掀开桶盖。 */
export function CircleDeleteButton({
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
}: CircleDeleteButtonProps) {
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
      <TrashIcon
        className={styles.icon}
        lidClassName={styles.binLid}
        bodyClassName={styles.binBody}
        accentClassName={styles.iconAccent}
      />
    </button>
  )
}
