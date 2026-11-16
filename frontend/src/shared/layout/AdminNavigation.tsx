import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import styles from './AdminNavigation.module.css'

export function AdminNavigation() {
  const { t } = useTranslation('exercises')
  return (
    <nav className={styles.navigation} aria-label={t(($) => $.administration)}>
      <NavLink to="/users">{t(($) => $.userManagement)}</NavLink>
      <NavLink to="/admin/exercises">{t(($) => $.adminTitle)}</NavLink>
      <NavLink to="/admin/flyway">{t(($) => $.migrations)}</NavLink>
      <NavLink to="/exercises">
        {t(($) => $.title)} <ArrowIcon direction="up-right" />
      </NavLink>
    </nav>
  )
}
