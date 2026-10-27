import { Link } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useAuth } from '@/shared/auth/useAuth'

export function NotFoundPage() {
  const { t } = useTranslation('notFound')
  const auth = useAuth()
  return (
    <Shell contentLang={getLocale()}>
      <h1>{t(($) => $.title)}</h1>
      <p className="state-description">{t(($) => $.description)}</p>
      <Link className="button" to={auth.status === 'ready' ? '/home' : '/'}>
        {t(($) => $.home)}
      </Link>
    </Shell>
  )
}
