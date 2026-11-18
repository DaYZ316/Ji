import { useTranslation } from 'react-i18next'

export function useAppNavigation() {
  const { t } = useTranslation('common')
  const { t: trainingText } = useTranslation('training')
  return [
    { path: '/home', label: t(($) => $.navigation.home) },
    { path: '/training', label: trainingText(($) => $.title) },
    { path: '/exercises', label: t(($) => $.navigation.exercises) },
  ] as const
}
