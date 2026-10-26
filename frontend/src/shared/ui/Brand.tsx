import { usePreferences } from '@/shared/lib/preferences'
import { useTranslation } from 'react-i18next'

export function Brand({ showName = true }: { showName?: boolean }) {
  const { theme } = usePreferences()
  const { t } = useTranslation('common')
  return (
    <span className="brand" role="img" aria-label={t(($) => $.brand.name)}>
      <img
        src={`/brand/ji-logo-${theme}.svg?v=6`}
        alt=""
        width="40"
        height="44"
        draggable={false}
      />
      {showName && <span lang="zh-CN">迹</span>}
    </span>
  )
}
