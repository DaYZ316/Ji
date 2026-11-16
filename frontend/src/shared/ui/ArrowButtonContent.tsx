import type { ComponentProps, ReactNode } from 'react'
import { ArrowIcon } from './ArrowIcon'
import styles from './ArrowIcon.module.css'

export function ArrowButtonContent({
  label,
  direction,
  className,
  iconClassName,
  ...props
}: Omit<ComponentProps<typeof ArrowIcon>, 'className' | 'direction'> & {
  label: ReactNode
  direction: 'left' | 'right'
  className?: string
  iconClassName?: string
}) {
  const arrow = <ArrowIcon {...props} direction={direction} className={iconClassName} />
  return (
    <span
      className={`${styles.content}${className ? ' ' + className : ''}`}
      data-arrow-swap={direction}
    >
      {direction === 'left' && arrow}
      <span className={styles.label} data-arrow-label>
        {label}
      </span>
      {direction === 'right' && arrow}
    </span>
  )
}
