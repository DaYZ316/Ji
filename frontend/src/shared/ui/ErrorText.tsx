import { useTranslation } from 'react-i18next'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'

export function ErrorText({ error }: { error?: ErrorDescription }) {
  const { t } = useTranslation('common')
  if (!error) return null
  return error.kind === 'server' ? (
    <span lang={error.locale}>{error.message}</span>
  ) : (
    <span lang={getLocale()}>{t(($) => $.errors[error.key])}</span>
  )
}
