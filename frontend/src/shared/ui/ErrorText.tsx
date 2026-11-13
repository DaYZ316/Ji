import { useTranslation } from 'react-i18next'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'

export function ErrorText({ error, context }: { error?: ErrorDescription; context?: 'save' }) {
  const { t } = useTranslation('common')
  if (!error) return null
  if (error.kind === 'server') return <span lang={error.locale}>{error.message}</span>
  let message: string
  switch (error.key) {
    case 'minLength':
      message = t(($) => $.errors.minLength, { min: error.values?.min ?? '' })
      break
    case 'maxLength':
      message = t(($) => $.errors.maxLength, { max: error.values?.max ?? '' })
      break
    case 'minimum':
      message = t(($) => $.errors.minimum, { min: error.values?.min ?? '' })
      break
    case 'maximum':
      message = t(($) => $.errors.maximum, { max: error.values?.max ?? '' })
      break
    case 'step':
      message = t(($) => $.errors.step, { step: error.values?.step ?? '' })
      break
    default:
      message = t(
        ($) =>
          $.errors[
            error.key === 'unknownOutcome' && context === 'save' ? 'saveOutcome' : error.key
          ],
      )
  }
  return <span lang={getLocale()}>{message}</span>
}
