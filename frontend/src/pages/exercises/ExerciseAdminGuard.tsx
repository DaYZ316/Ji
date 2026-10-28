import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { LoadingState } from '@/shared/ui/LoadingState'

export function ExerciseAdminGuard({ children }: { children: ReactNode }) {
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('exercises')
  if (error) return null
  if (!user) return <LoadingState label={t(($) => $.permissions)} />
  if (user.role !== 'ADMIN')
    return (
      <>
        <h1>{t(($) => $.denied)}</h1>
        <p>{t(($) => $.deniedHelp)}</p>
      </>
    )
  return children
}
