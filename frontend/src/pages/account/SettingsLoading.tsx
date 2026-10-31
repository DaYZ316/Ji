import { useTranslation } from 'react-i18next'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import styles from './AccountPage.module.css'

export function SecurityLoading() {
  const { t } = useTranslation('common')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.loading.account)}
      fallback={
        <div className={styles.securityLoading} aria-hidden="true">
          <Skeleton shape="rectangle" />
        </div>
      }
    />
  )
}

export function ConnectionsLoading() {
  const { t } = useTranslation('account')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.oauth.verifying)}
      fallback={
        <div className={`${styles.bindings} ${styles.connectionsLoading}`} aria-hidden="true">
          <div className={`${styles.binding} ${styles.bindingSummary}`}>
            <div className={styles.loadingIdentity}>
              <Skeleton shape="circle" />
              <div className={styles.loadingIdentityText}>
                <Skeleton />
                <Skeleton />
              </div>
            </div>
            <div className={styles.loadingAction}>
              <Skeleton shape="rectangle" />
            </div>
          </div>
        </div>
      }
    />
  )
}
