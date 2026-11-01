import { useEffect, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Avatar } from '@/shared/ui/Avatar'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import styles from './Shell.module.css'

export function AccountMenu() {
  const { user, error } = useCurrentUser()
  const { t } = useTranslation('common')
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const navigationId = useId()
  const displayName = user?.nickname || user?.username || ''
  const label = [t(($) => $.navigation.account), displayName].filter(Boolean).join(' · ')

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div
      className={styles.accountMenu}
      ref={container}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <Tooltip content={label} side="bottom">
        <button
          type="button"
          ref={trigger}
          className={styles.accountAvatar}
          aria-label={label}
          aria-expanded={open}
          aria-controls={navigationId}
          onClick={() => setOpen((current) => !current)}
        >
          <Avatar name={displayName} url={user?.avatarUrl} />
        </button>
      </Tooltip>
      {open && (
        <div className={styles.accountPanel} id={navigationId}>
          {user ? (
            <div className={styles.accountIdentity}>
              <strong>{displayName}</strong>
              <span>
                {user.role === 'ADMIN' ? t(($) => $.header.admin) : t(($) => $.header.user)}
              </span>
            </div>
          ) : !error ? (
            <p className={styles.accountIdentity}>{t(($) => $.header.userLoading)}</p>
          ) : null}
          <nav
            className={styles.accountLinks}
            aria-label={t(($) => $.navigation.account)}
            onClick={() => setOpen(false)}
          >
            <NavLink to="/profile" end>
              {t(($) => $.navigation.personalHome)}
            </NavLink>
            <NavLink to="/account">{t(($) => $.navigation.settings)}</NavLink>
            {user?.role === 'ADMIN' && (
              <>
                <NavLink to="/admin/exercises">{t(($) => $.navigation.exerciseManagement)}</NavLink>
                <NavLink to="/admin/flyway">{t(($) => $.navigation.flyway)}</NavLink>
              </>
            )}
          </nav>
        </div>
      )}
    </div>
  )
}
