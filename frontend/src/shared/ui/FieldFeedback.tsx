import type { ErrorDescription } from '@/shared/api/errors'
import { ErrorText } from './ErrorText'
import styles from './FieldFeedback.module.css'

export function FieldFeedback({ name, error }: { name: string; error?: ErrorDescription }) {
  return error ? (
    <small className={styles.message} id={'field-error-' + name} role="alert">
      <ErrorText error={error} />
    </small>
  ) : null
}
