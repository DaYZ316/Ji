import type { ErrorDescription } from '@/shared/api/errors'
import { useTranslation } from 'react-i18next'
import { ContentSkeleton } from '@/shared/ui/Skeleton'

export function LoadState({ error }: { error?: ErrorDescription }) {
  const { t } = useTranslation('common')
  return error ? null : <ContentSkeleton label={t(($) => $.loading.account)} />
}
