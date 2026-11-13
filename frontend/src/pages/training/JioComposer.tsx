import type {FormEvent, ReactNode} from 'react'
import {useTranslation} from 'react-i18next'
import {Button} from '@/shared/ui/Button'
import {PageTransitionDots} from '@/shared/ui/PageTransition'
import {JioActionIcon} from '@/shared/jio/JioActionIcon'
import {submitOnEnter} from './submitOnEnter'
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
                              actions,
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
  actions?: ReactNode
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const {t} = useTranslation('jio')
  return (
    <form className={styles.composer} data-disabled={disabled || undefined} onSubmit={onSubmit}>
      <label className={styles.label} htmlFor={id}>
        {t(($) => $.message)}
      </label>
      <textarea
        id={id}
        rows={1}
        maxLength={4000}
        value={value}
        placeholder={t(($) => $.placeholder)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <div className={styles.controls}>
        <div className={styles.options}>{options}</div>
        <div className={styles.actions}>
          {actions}
          {stopping ? (
            <Button
              className={styles.action}
              disabled={stopping.disabled}
              aria-label={t(($) => $.stop)}
              onClick={stopping.onStop}
            >
              <JioActionIcon name="stop"/>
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
                <PageTransitionDots size="button" count={3}/>
              ) : (
                <JioActionIcon name="send"/>
              )}
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
