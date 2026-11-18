import { NavLink, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import { useAppNavigation } from './appNavigation'
import styles from './MobileNavigation.module.css'

const icons = {
  home: 'm3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9',
  training: 'M8 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-2M8 3h8v4H8zM8 12h2m3 0h3m-8 4h2m3 0h3',
  exercises: 'M3 9v6m3-9v12m0-6h12m0-6v12m3-9v6',
}

export function MobileNavigation() {
  const { t } = useTranslation('common')
  const location = useLocation()
  const links = useAppNavigation()
  const { open } = useJio()
  const current = links.find(
    ({ path }) => location.pathname === path || location.pathname.startsWith(path + '/'),
  )?.path

  return (
    <nav
      className={styles.navigation}
      lang={getLocale()}
      aria-label={t(($) => $.navigation.main)}
      data-mobile-navigation={open ? 'hidden' : 'visible'}
      hidden={open}
    >
      <div className={styles.dock}>
        {links.map(({ path, label, icon }) => (
          <NavLink
            key={path}
            className={styles.link}
            to={path}
            end={path === '/home'}
            state={{ headerNavFrom: current }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={icons[icon]} />
            </svg>
            <span>{label}</span>
          </NavLink>
        ))}
        <span className={styles.marker} aria-hidden="true" />
      </div>
    </nav>
  )
}
