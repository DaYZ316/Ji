import { ButtonLink } from '@/shared/ui/Button'
import { Shell } from '@/shared/layout/Shell'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useAuth } from '@/shared/auth/useAuth'
import { useBackClick } from '@/shared/lib/backNavigation'
import { useReveal } from '@/shared/ui/reveal/useReveal'

export function NotFoundPage() {
  const { t } = useTranslation('notFound')
  const auth = useAuth()
  const handleBackClick = useBackClick()
  const reveal = useReveal<HTMLElement>()
  const linkReveal = useReveal<HTMLAnchorElement>(true)
  return (
    <Shell contentLang={getLocale()}>
      <h1 ref={reveal}>{t(($) => $.title)}</h1>
      <p ref={reveal} className="state-description">
        {t(($) => $.description)}
      </p>
      <ButtonLink
        ref={linkReveal}
        variant="primary"
        to={auth.status === 'ready' ? '/home' : '/'}
        onClick={handleBackClick}
        data-navigate-back=""
      >
        {t(($) => $.home)}
      </ButtonLink>
    </Shell>
  )
}
