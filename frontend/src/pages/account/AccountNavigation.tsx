import type { FocusEvent, PointerEvent } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import styles from './AccountWorkspace.module.css'

type Section = 'profile' | 'settings'

// The free segment takes the login button's press: orange spreads from the pointer, or the center on keyboard focus.
function setHoverOrigin(event: PointerEvent<HTMLAnchorElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--nav-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--nav-hover-y', `${event.clientY - rect.top}px`)
}

function centerHoverOrigin(event: FocusEvent<HTMLAnchorElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--nav-hover-x', '50%')
  event.currentTarget.style.setProperty('--nav-hover-y', '50%')
}

export function AccountNavigation() {
  const { t } = useTranslation('account')
  const location = useLocation()
  const current: Section = location.pathname === '/account' ? 'settings' : 'profile'
  // Switching through this control remembers the previous segment so the thumb can slide over from it.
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
        onPointerEnter={setHoverOrigin}
        onFocus={centerHoverOrigin}
      >
        {t(($) => $.center.title)}
      </NavLink>
      <NavLink
        to="/account"
        state={{ accountNavFrom: current }}
        onPointerEnter={setHoverOrigin}
        onFocus={centerHoverOrigin}
      >
        {t(($) => $.settings.title)}
      </NavLink>
    </nav>
  )
}
