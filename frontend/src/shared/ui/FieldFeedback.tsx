import type { ErrorDescription } from '@/shared/api/errors'
import { ErrorText } from './ErrorText'
import { FieldMessage } from './FieldMessage'

export function FieldFeedback({ name, error }: { name: string; error?: ErrorDescription }) {
  return (
    <FieldMessage id={'field-error-' + name} signal={error}>
      {error ? <ErrorText error={error} /> : undefined}
    </FieldMessage>
  )
}
