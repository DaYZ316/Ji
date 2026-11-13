import { useTranslation } from 'react-i18next'

export function useSessionLoading() {
  const { t } = useTranslation('common')
  const title = t(($) => $.session.loading)
  return { title, description: t(($) => $.session.waiting), label: title }
}
