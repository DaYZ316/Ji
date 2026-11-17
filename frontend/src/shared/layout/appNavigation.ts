import { useTranslation } from 'react-i18next'

export function useAppNavigation() {
  const { t } = useTranslation('common')
  const { t: trainingText } = useTranslation('training')
  return [
    { path: '/home', label: t(($) => $.navigation.home), icon: 'home' },
    { path: '/training', label: trainingText(($) => $.title), icon: 'training' },
    { path: '/exercises', label: t(($) => $.navigation.exercises), icon: 'exercises' },
  ] as const
}
