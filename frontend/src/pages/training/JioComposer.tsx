import type { FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import { submitOnEnter } from './submitOnEnter'
import styles from './JioComposer.module.css'

// Sidebar message box shared by the empty state and an open conversation.
export function JioComposer({
  id,
  value,
  disabled,
  canSend,
  busy = false,
  stopping,
  options,
  onChange,
  onSubmit,
}: {
  id: string
  value: string
  disabled: boolean
  canSend: boolean
  busy?: boolean
  stopping?: { disabled: boolean; onStop: () => void }
  options: ReactNode
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation('jio')
  return (
    <form className={styles.composer} data-disabled={disabled || undefined} onSubmit={onSubmit}>
      <label className={styles.label} htmlFor={id}>
        {t(($) => $.message)}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={4000}
        value={value}
        placeholder={t(($) => $.placeholder)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <div className={styles.controls}>
        <div className={styles.options}>{options}</div>
        {stopping ? (
          <Button
            className={styles.action}
            disabled={stopping.disabled}
            aria-label={t(($) => $.stop)}
            onClick={stopping.onStop}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
            </svg>
          </Button>
        ) : (
          <Button
            type="submit"
            className={styles.action}
            disabled={!canSend || busy}
            aria-busy={busy}
            aria-label={busy ? t(($) => $.sending) : t(($) => $.send)}
          >
            {busy ? (
              <PageTransitionDots size="button" count={3} />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 19V5M6 11l6-6 6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </Button>
        )}
      </div>
    </form>
  )
}
