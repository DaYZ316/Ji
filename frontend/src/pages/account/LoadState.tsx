import type { ErrorDescription } from '@/shared/api/errors'
import { useTranslation } from 'react-i18next'
import { LoadingState } from '@/shared/ui/LoadingState'

export function LoadState({ error }: { error?: ErrorDescription }) {
  const { t } = useTranslation('common')
  return error ? null : <LoadingState label={t(($) => $.loading.account)} />
}
