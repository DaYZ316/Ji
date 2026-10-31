import { useTranslation } from 'react-i18next'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import styles from './Profile.module.css'

export function ProfileHeroLoading() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.loading.account)}
      fallback={
        <div className={styles.profileLoading} aria-hidden="true">
          <div className={styles.identity}>
            <div className={`${styles.dial} ${styles.loadingAvatar}`}>
              <Skeleton shape="circle" />
            </div>
            <div className={`${styles.nameplate} ${styles.loadingName}`}>
              <Skeleton />
              <Skeleton />
              <Skeleton shape="rectangle" />
            </div>
          </div>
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
                  {index === 0 && <Skeleton />}
                  {index === 1 && (
                    <>
                      <span className={styles.meter}>
                        <span />
                        <span />
                        <span />
                      </span>
                      <Skeleton />
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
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
          {Array.from({ length: 5 }, (_, index) => (
            <div
              className={`${index < 2 ? styles.metric : styles.detail} ${styles.loadingReading}`}
              key={index}
            >
              <Skeleton />
              <Skeleton />
            </div>
          ))}
        </div>
      }
    />
  )
}
