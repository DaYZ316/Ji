import type {ComponentProps} from 'react'
import {getLocale} from '@/shared/i18n/i18n'
import {PageTransitionDots} from './PageTransition'
import {Button} from './Button'
import styles from './LoadingButton.module.css'

export function LoadingButton({
                                busy,
                                busyLabel,
                                children,
                                disabled,
                                className,
                                ...props
                              }: ComponentProps<typeof Button> & { busy: boolean; busyLabel: string }) {
  return (
    <>
      <Button
        {...props}
        type={props.type ?? 'submit'}
        className={`${styles.button}${className ? ' ' + className : ''}`}
        disabled={disabled || busy}
        aria-busy={busy}
        lang={getLocale()}
      >
        <span className={styles.content}>{children}</span>
        {busy && (
          <span className={styles.loader} aria-hidden="true">
            <PageTransitionDots size="button" count={3}/>
          </span>
        )}
      </Button>
      <span className={styles.announcement} role="status" lang={getLocale()}>
        {busy ? busyLabel : ''}
      </span>
    </>
  )
}
