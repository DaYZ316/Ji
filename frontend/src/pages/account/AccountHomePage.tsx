import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { statusName, tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import styles from './AccountWorkspace.module.css'

export function AccountHomePage() {
  const { t } = useTranslation('account')
  const { data, error } = useAccountData()
  const { user } = useCurrentUser()
  const headingReveal = useReveal<HTMLDivElement>()
  const gridReveal = useReveal<HTMLDivElement>()
  const shortcutsReveal = useReveal<HTMLElement>()
  const identity = user?.id === data?.user.id ? user : data?.user
  const displayName = identity?.nickname || identity?.username || ''
  return (
    <Shell wide>
      <div ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.home.title)}</h1>
          <p>{t(($) => $.home.description)}</p>
        </div>
        {data && (
          <Link className={styles.identityLink} to="/profile">
            <span className={styles.smallAvatar} aria-hidden="true">
              <Avatar seed={identity?.id} url={identity?.avatarUrl} />
            </span>
            <span>{displayName}</span>
            <span aria-hidden="true">↗</span>
          </Link>
        )}
      </div>
      <div ref={gridReveal} className={styles.homeGrid}>
        <section className={styles.libraryFeature} aria-labelledby="home-library-title">
          <div>
            <h2 id="home-library-title">{t(($) => $.home.libraryTitle)}</h2>
            <p>{t(($) => $.home.libraryNote)}</p>
          </div>
          <div className={styles.featureActions}>
            <Link className="button" to="/exercises">
              {t(($) => $.home.explore)} <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/exercises?view=FAVORITES">{t(($) => $.home.favorites)}</Link>
          </div>
        </section>
        <section className={styles.panel} aria-labelledby="home-account-title">
          <div className={styles.panelHeading}>
            <h2 id="home-account-title">{t(($) => $.home.account)}</h2>
            <Link to="/profile" aria-label={t(($) => $.center.title)}>
              ↗
            </Link>
          </div>
          {!data ? (
            <LoadState error={error} />
          ) : (
            <dl className={styles.facts}>
              <div>
                <dt>{t(($) => $.home.username)}</dt>
                <dd>{data.user.username}</dd>
              </div>
              <div>
                <dt>{t(($) => $.home.tier)}</dt>
                <dd>{tierName(data.membership.tier)}</dd>
              </div>
              <div>
                <dt>{t(($) => $.home.status)}</dt>
                <dd>{statusName(data.membership.status)}</dd>
              </div>
              <div>
                <dt>{t(($) => $.home.joined)}</dt>
                <dd>{date(data.user.createdAt)}</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
      <section
        ref={shortcutsReveal}
        className={styles.homeSection}
        aria-labelledby="home-shortcuts-title"
      >
        <h2 id="home-shortcuts-title">{t(($) => $.home.shortcuts)}</h2>
        <div className={styles.shortcuts}>
          <Link className={styles.linkRow} to="/profile">
            <span>
              <strong>{t(($) => $.center.title)}</strong>
              <span>{t(($) => $.home.profileNote)}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
          <Link className={styles.linkRow} to="/membership">
            <span>
              <strong>{t(($) => $.home.membership)}</strong>
              <span>{t(($) => $.home.membershipNote)}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
          <Link className={styles.linkRow} to="/account">
            <span>
              <strong>{t(($) => $.settings.title)}</strong>
              <span>{t(($) => $.home.settingsNote)}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </Shell>
  )
}
