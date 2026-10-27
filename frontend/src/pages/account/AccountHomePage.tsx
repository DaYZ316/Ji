import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { tierName, statusName } from '@/shared/account/labels'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import styles from './Account.module.css'

export function AccountHomePage() {
  const { t } = useTranslation('account')
  const { data, error } = useAccountData()
  return (
    <Shell>
      <h1>{t(($) => $.home.title)}</h1>
      <p className={styles.intro}>{t(($) => $.home.description)}</p>
      {!data ? (
        <LoadState error={error} />
      ) : (
        <>
          <section className={styles.section} aria-labelledby="home-account-title">
            <div className={styles.sectionTitle}>
              <h2 id="home-account-title">{t(($) => $.home.account)}</h2>
              <p>{t(($) => $.home.accountDescription)}</p>
            </div>
            <div className={styles.panel}>
              <dl className={styles.details}>
                <dt>{t(($) => $.home.username)}</dt>
                <dd>{data.user.username}</dd>
                <dt>{t(($) => $.home.tier)}</dt>
                <dd>{tierName[data.membership.tier]}</dd>
                <dt>{t(($) => $.home.status)}</dt>
                <dd>{statusName[data.membership.status]}</dd>
              </dl>
              <Link className="button" to="/account">
                {t(($) => $.home.manageAccount)}
              </Link>
            </div>
          </section>
          <section className={styles.section} aria-labelledby="home-membership-title">
            <div className={styles.sectionTitle}>
              <h2 id="home-membership-title">{t(($) => $.home.membership)}</h2>
              <p>{t(($) => $.home.membershipDescription)}</p>
            </div>
            <div className={styles.panel}>
              <p className={styles.intro}>{t(($) => $.home.membershipNote)}</p>
              <Link className="button secondary" to="/membership">
                {t(($) => $.home.viewMembership)}
              </Link>
            </div>
          </section>
        </>
      )}
    </Shell>
  )
}
