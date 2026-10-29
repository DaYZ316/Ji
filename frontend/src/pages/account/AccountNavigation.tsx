import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import styles from './AccountWorkspace.module.css'

export function AccountNavigation() {
  const { t } = useTranslation('account')
  return (
    <nav className={styles.accountNav} aria-label={t(($) => $.settings.sections)}>
      <NavLink to="/profile">{t(($) => $.center.title)}</NavLink>
      <NavLink to="/account">{t(($) => $.settings.title)}</NavLink>
    </nav>
  )
}
