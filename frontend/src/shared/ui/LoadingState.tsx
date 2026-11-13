import {getLocale} from '@/shared/i18n/i18n'
import styles from './LoadingState.module.css'

export function LoadingState({
                               label,
                               layout = 'inline',
                             }: {
  label: string
  layout?: 'inline' | 'block'
}) {
  return (
    <div className={`${styles.state} ${styles[layout]}`} role="status" lang={getLocale()}>
      <span>{label}</span>
    </div>
  )
}
