import { LocalizedText } from '@/shared/ui/LocalizedText'
import type { ReactNode } from 'react'
import { ButtonLink } from '@/shared/ui/Button'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useBackClick } from '@/shared/lib/backNavigation'
import { useTranslation } from 'react-i18next'

export function AdminOnly({ children, title }: { children: ReactNode; title?: string }) {
  const { t } = useTranslation('common')
  const { t: usersText } = useTranslation('users')
  const handleBackClick = useBackClick()
  const heading = title ?? usersText(($) => $.title)
  const { user, error } = useCurrentUser()
  if (error) return <h1>{heading}</h1>
  if (!user)
    return (
      <>
        <h1>{heading}</h1>
        <div className="state-loading">
          <LoadingState label={t(($) => $.loading.permissions)} />
        </div>
      </>
    )
  if (user.role !== 'ADMIN')
    return (
      <>
        <h1>
          <LocalizedText ns="common">{(text) => text(($) => $.errors.denied)}</LocalizedText>
        </h1>
        <p className="state-description">
          <LocalizedText ns="usersFeedback">{(text) => text(($) => $.denied)}</LocalizedText>
        </p>
        <ButtonLink variant="primary" to="/home" onClick={handleBackClick} data-navigate-back="">
          <LocalizedText ns="usersFeedback">{(text) => text(($) => $.backHome)}</LocalizedText>
        </ButtonLink>
      </>
    )
  return children
}
