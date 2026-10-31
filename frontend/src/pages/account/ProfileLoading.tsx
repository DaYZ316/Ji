import { useTranslation } from 'react-i18next'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import styles from './Profile.module.css'

export function ProfileHeroLoading({ revealing }: { revealing: boolean }) {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  return (
    <div
      className={styles.loadingOverlay}
      data-revealing={revealing || undefined}
      aria-hidden={revealing || undefined}
      aria-busy={!revealing}
      aria-label={t(($) => $.loading.account)}
    >
        <div className={styles.profileLoading} aria-hidden="true">
          <div className={styles.identity}>
            <div className={`${styles.dial} ${styles.loadingAvatar}`}>
              <Skeleton shape="circle" />
            </div>
            <div className={`${styles.nameplate} ${styles.loadingName}`}>
              <Skeleton />
              <Skeleton />
            </div>
          </div>
          <div className={styles.cardDetails}>
            <div className={styles.profileTitle}>
              <h2>{accountText(($) => $.profile.title)}</h2>
            </div>
            <ProfileDetailsLoading />
            <dl className={`${styles.tallies} ${styles.loadingTallies}`}>
              {[
                accountText(($) => $.center.joined),
                accountText(($) => $.center.tier),
                accountText(($) => $.center.role),
              ].map((label, index) => (
                <div className={styles.tally} key={index}>
                  <dt>{label}</dt>
                  <dd>
                    <Skeleton />
                    {index === 1 && (
                      <>
                        <span className={styles.meter}>
                          <span />
                          <span />
                          <span />
                        </span>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles.loadingBody}>
            <ProfileBoardLoading />
          </div>
        </div>
    </div>
  )
}

export function ProfileDetailsLoading() {
  const { t } = useTranslation('account')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.profile.loading)}
      fallback={
        <dl className={styles.personalDetails} aria-hidden="true">
          {[
            t(($) => $.profile.birthDateLabel),
            t(($) => $.profile.genderLabel),
            t(($) => $.profile.emailLabel),
          ].map((label, index) => (
            <div className={styles.detail} key={index}>
              <dt>{label}</dt>
              <dd>
                <Skeleton />
              </dd>
            </div>
          ))}
        </dl>
      }
    />
  )
}

export function ProfileBoardLoading() {
  const { t } = useTranslation('account')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.profile.loading)}
      fallback={
        <div className={styles.metrics} aria-hidden="true">
          {Array.from({ length: 2 }, (_, index) => (
            <div className={`${styles.metric} ${styles.loadingReading}`} key={index}>
              <Skeleton />
              <Skeleton />
            </div>
          ))}
        </div>
      }
    />
  )
}
