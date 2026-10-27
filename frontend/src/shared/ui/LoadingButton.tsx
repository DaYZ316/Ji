import type { ComponentProps } from 'react'
import { getLocale } from '@/shared/i18n/i18n'
import { PageTransitionDots } from './PageTransition'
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
        <span className={styles.content}>{children}</span>
        {busy && (
          <span className={styles.loader} aria-hidden="true">
            <PageTransitionDots size="button" count={3} />
          </span>
        )}
      </button>
      <span className={styles.announcement} role="status" lang={getLocale()}>
        {busy ? busyLabel : ''}
      </span>
    </>
  )
}
