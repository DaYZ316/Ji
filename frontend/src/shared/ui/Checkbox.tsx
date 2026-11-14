import type { ComponentProps, ReactNode } from 'react'
import styles from './Checkbox.module.css'

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & {
  children: ReactNode
}

export function Checkbox({ children, className, ...props }: CheckboxProps) {
  return (
    <label className={`${styles.checkbox}${className ? ' ' + className : ''}`}>
      <input {...props} className={styles.input} type="checkbox" />
      <span className={styles.control} aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none">
          <path d="m5 10 3.25 3.25L15 6.5" />
        </svg>
      </span>
      <span className={styles.label}>{children}</span>
    </label>
  )
}
