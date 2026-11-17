import type { ReactElement, ReactNode } from 'react'
import { cloneElement, useId, useState } from 'react'
import styles from './FloatingField.module.css'
import { SearchSelect } from './SearchSelect'
import { FieldMessage } from './FieldMessage'
import { signalFieldError } from './fieldFeedbackMotion'

type Props = {
  label: ReactNode
  children: ReactElement<{
    id?: string
    placeholder?: string
    onInvalid?: unknown
    'aria-invalid'?: boolean | 'true' | 'false'
    'aria-describedby'?: string
  }>
  className?: string
}

// Adapted from Maximinodotpy's Uiverse input; license in public/licenses/uiverse-input.txt.
export function FloatingField({ label, children, className = '' }: Props) {
  const generatedId = useId()
  const id = children.props.id ?? generatedId
  const errorId = generatedId + '-validation'
  const [nativeError, setNativeError] = useState<string>()
  return (
    <div
      className={`${styles.group} ${className}`}
      data-floating-field
      onInputCapture={() => setNativeError(undefined)}
      onInvalidCapture={(event) => {
        signalFieldError(event.currentTarget)
        if (event.defaultPrevented || children.props.onInvalid) return
        const control = event.target
        if (!(
          control instanceof HTMLInputElement ||
          control instanceof HTMLTextAreaElement ||
          control instanceof HTMLSelectElement
        ))
          return
        event.preventDefault()
        setNativeError(control.validationMessage)
        const firstInvalid = control.form?.querySelector(
          'input:invalid, select:invalid, textarea:invalid',
        )
        if (!firstInvalid || firstInvalid === control) control.focus()
      }}
    >
      {cloneElement(children, {
        id,
        ...(nativeError
          ? {
              'aria-invalid': true,
              'aria-describedby': [children.props['aria-describedby'], errorId]
                .filter(Boolean)
                .join(' '),
            }
          : {}),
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
      <span className={styles.feedback} data-field-feedback />
      <FieldMessage id={errorId}>{nativeError}</FieldMessage>
    </div>
  )
}
