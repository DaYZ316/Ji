import { Link } from 'react-router'
import { usePreferences } from '@/shared/lib/preferences'
import { useTranslation } from 'react-i18next'

export function Brand({ showName = true, label }: { showName?: boolean; label?: string }) {
  const { theme } = usePreferences()
  const { t } = useTranslation('common')
  return (
    <Link to="/" className="brand" aria-label={label ?? t(($) => $.brand.home)} draggable={false}>
      <img
        src={`/brand/ji-logo-${theme}.svg?v=6`}
        alt=""
        width="40"
        height="44"
        draggable={false}
      />
      {showName && <span lang="zh-CN">迹</span>}
    </Link>
  )
}
