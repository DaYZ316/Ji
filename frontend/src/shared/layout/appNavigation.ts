import { useTranslation } from 'react-i18next'

export function useAppNavigation() {
  const { t } = useTranslation('common')
  const { t: trainingText } = useTranslation('training')
  return [
    { path: '/home', label: t(($) => $.navigation.home), icon: 'home' },
    { path: '/training', label: trainingText(($) => $.title), icon: 'training' },
    { path: '/nutrition', label: t(($) => $.navigation.nutrition), icon: 'nutrition' },
    { path: '/progress', label: t(($) => $.navigation.progress), icon: 'progress' },
  ] as const
}
