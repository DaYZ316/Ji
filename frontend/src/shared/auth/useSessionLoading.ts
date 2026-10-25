import { useTranslation } from 'react-i18next'
import { useServiceConnection } from '@/shared/api/useServiceConnection'
import { useAuth } from './useAuth'

export function useSessionLoading() {
  const auth = useAuth()
  const connection = useServiceConnection()
  const { t } = useTranslation('common')
  const connecting = auth.status === 'loading' && auth.phase === 'connecting'
  const title = connecting ? t(($) => $.connection.connecting) : t(($) => $.session.loading)
  const description = connecting
    ? connection.slow
      ? t(($) => $.connection.firstConnection)
      : title
    : t(($) => $.session.waiting)
  return { title, description, label: connecting ? description : title }
}
