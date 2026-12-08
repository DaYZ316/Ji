import { useTranslation } from 'react-i18next'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { AiLoading } from './AiSettings'
import styles from './AccountPage.module.css'

export function SettingsEntryLoading({
  section,
}: {
  section: 'appearance-title' | 'training-sound' | 'security-title' | 'connections' | 'ai'
}) {
  const { t } = useTranslation('common')
  if (section === 'ai') return <AiLoading />
  return (
    <LoadingRegion
      pending
      label={t(($) => $.loading.account)}
      fallback={
        <div className={styles.entryLoading} aria-hidden="true">
          {section !== 'security-title' && (
            <div className={styles.entryIntro}>
              <Skeleton />
            </div>
          )}
          {section === 'appearance-title' || section === 'training-sound' ? (
            <div>
              {[0, 1].map((index) => (
                <div className={styles.entryPreference} key={index}>
                  <div className={styles.loadingIdentityText}>
                    <Skeleton />
                    <Skeleton />
                  </div>
                  <div className={styles.entryChoices}>
                    <Skeleton shape="rectangle" />
                  </div>
                </div>
              ))}
            </div>
          ) : section === 'security-title' ? (
            <SecurityLoading />
          ) : (
            <div className={styles.bindings}>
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
          )}
        </div>
      }
    />
  )
}

export function SecurityLoading() {
  const { t } = useTranslation('common')
  return (
    <LoadingRegion
      pending
      label={t(($) => $.loading.account)}
      fallback={
        <div className={styles.securitySection} aria-hidden="true">
          <div className={`${styles.securityHeading} ${styles.securityLoadingHeading}`}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.passwordPanel}>
            <div className={styles.form}>
              <div className={styles.passwordFields}>
                {[0, 1, 2].map((index) => (
                  <div className={styles.passwordLoadingField} key={index}>
                    <Skeleton shape="rectangle" />
                  </div>
                ))}
              </div>
              <Skeleton />
              <div
                className={`${styles.actions} ${styles.passwordActions} ${styles.securityLoading}`}
              >
                <Skeleton shape="rectangle" />
                <Skeleton shape="rectangle" />
              </div>
            </div>
          </div>
          <div className={styles.exit + ' ' + styles.securityLoading}>
            <div className={`${styles.sessionCopy} ${styles.loadingIdentityText}`}>
              <Skeleton />
              <Skeleton />
            </div>
            <Skeleton shape="rectangle" />
          </div>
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
