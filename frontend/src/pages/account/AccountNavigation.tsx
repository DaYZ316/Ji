import { NavLink, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import styles from './AccountWorkspace.module.css'

type Section = 'profile' | 'settings'

export function AccountNavigation() {
  const { t } = useTranslation('account')
  const location = useLocation()
  const current: Section = location.pathname === '/account' ? 'settings' : 'profile'
  // Switching through this control remembers the previous segment so the thumb can animate from it.
  const from = (location.state as { accountNavFrom?: Section } | null)?.accountNavFrom
  return (
    <nav
      className={styles.accountNav}
      aria-label={t(($) => $.settings.sections)}
      data-current={current}
      data-from={from !== current ? from : undefined}
    >
      <NavLink
        to="/profile"
        state={{ accountNavFrom: current }}
      >
        {t(($) => $.center.title)}
      </NavLink>
      <NavLink
        to="/account"
        state={{ accountNavFrom: current }}
      >
        {t(($) => $.settings.title)}
      </NavLink>
    </nav>
  )
}
