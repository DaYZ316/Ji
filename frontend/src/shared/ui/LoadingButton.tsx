import type { ComponentProps } from 'react'
import { getLocale } from '@/shared/i18n/i18n'
import { LoadingIndicator } from './LoadingIndicator'
import styles from './LoadingButton.module.css'

export function LoadingButton({
  busy,
  busyLabel,
  children,
  disabled,
  className,
  ...props
}: ComponentProps<'button'> & { busy: boolean; busyLabel: string }) {
  return (
    <>
      <button
        {...props}
        className={`${styles.button}${className ? ' ' + className : ''}`}
        disabled={disabled || busy}
        aria-busy={busy}
        lang={getLocale()}
      >
        <span className={styles.slot} aria-hidden="true">
          {busy && <LoadingIndicator size="sm" tone="inherit" />}
        </span>
        {children}
      </button>
      <span className={styles.announcement} role="status" lang={getLocale()}>
        {busy ? busyLabel : ''}
      </span>
    </>
  )
}
