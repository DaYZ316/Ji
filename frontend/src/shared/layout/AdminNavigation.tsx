import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import styles from './AdminNavigation.module.css'

export function AdminNavigation() {
  const { t } = useTranslation('exercises')
  const { t: commonText } = useTranslation('common')
  return (
    <nav className={styles.navigation} aria-label={t(($) => $.administration)}>
      <NavLink to="/users">{t(($) => $.userManagement)}</NavLink>
      <NavLink to="/admin/exercises">{t(($) => $.adminTitle)}</NavLink>
      <NavLink to="/admin/flyway">{t(($) => $.migrations)}</NavLink>
      <NavLink to="/admin/ai">{commonText(($) => $.navigation.officialAi)}</NavLink>
      <NavLink to="/admin/redemption-codes">
        {commonText(($) => $.navigation.redemptionCodes)}
      </NavLink>
      <NavLink className={styles.libraryLink} to="/exercises">
        {t(($) => $.title)}
        <ArrowIcon direction="up-right" strokeWidth="1.8">
          <path d="m8 16 8-8M8 8h8v8" />
        </ArrowIcon>
      </NavLink>
    </nav>
  )
}
