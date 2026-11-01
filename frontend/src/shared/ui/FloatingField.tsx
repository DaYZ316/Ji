import { cloneElement, useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import styles from './FloatingField.module.css'
import { SearchSelect } from './SearchSelect'

type Props = {
  label: ReactNode
  children: ReactElement<{ id?: string; placeholder?: string }>
  className?: string
}

// Adapted from Maximinodotpy's Uiverse input; license in public/licenses/uiverse-input.txt.
export function FloatingField({ label, children, className = '' }: Props) {
  const generatedId = useId()
  const id = children.props.id ?? generatedId
  return (
    <div className={`${styles.group} ${className}`}>
      {cloneElement(children, {
        id,
        ...(children.type === 'select' || children.type === SearchSelect
          ? {}
          : { placeholder: children.props.placeholder ?? ' ' }),
      })}
      <fieldset className={styles.outline} aria-hidden="true">
        <legend className={styles.notch}>
          <span>{label}</span>
        </legend>
      </fieldset>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
    </div>
  )
}
