import { getLocale } from '@/shared/i18n/i18n'
import { LoadingIndicator, type LoadingSize } from './LoadingIndicator'
import styles from './LoadingState.module.css'

export function LoadingState({
  label,
  layout = 'inline',
  size = 'md',
}: {
  label: string
  layout?: 'inline' | 'block'
  size?: LoadingSize
}) {
  return (
    <div className={`${styles.state} ${styles[layout]}`} role="status" lang={getLocale()}>
      <LoadingIndicator size={size} />
      <span>{label}</span>
    </div>
  )
}
