import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { patchProfile } from './api'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import { ProfileEditor } from './ProfileEditor'
import { AccountNavigation } from './AccountNavigation'
import styles from './AccountPage.module.css'
import workspace from './AccountWorkspace.module.css'

export function ProfilePage() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const { data, error } = useAccountData()
  const { user, updateAvatar } = useCurrentUser()
  const toast = useToast()
  const [operation, setOperation] = useState<'profile' | null>(null)
  const [avatarError, setAvatarError] = useState<ErrorDescription>()
  const busy = operation !== null
  const identity = user?.id === data?.user.id ? user : data?.user
  const displayName = identity?.nickname || identity?.username || ''
  useErrorNotification('avatar', avatarError, 'save')
  return (
    <Shell wide>
      <div className={workspace.heading}>
        <div>
          <h1>{accountText(($) => $.center.title)}</h1>
          <p>{accountText(($) => $.center.description)}</p>
        </div>
        <AccountNavigation />
      </div>
      <div className={styles.layout}>
        <aside className={styles.identity} aria-label={accountText(($) => $.center.identity)}>
          {!data ? (
            <LoadState error={error} />
          ) : (
            <>
              <div className={styles.identityHeading}>
                <span className={styles.avatar} aria-hidden="true">
                  <Avatar name={displayName} url={identity?.avatarUrl} />
                </span>
                <div className={styles.identityName}>
                  <h2>{displayName}</h2>
                  <p className={styles.username}>{data.user.username}</p>
                </div>
              </div>
              <button type="button" className="secondary" disabled>
                {accountText(($) => $.welcome.upload)}
              </button>
              {identity?.avatarUrl && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setAvatarError(undefined)
                    setOperation('profile')
                    void patchProfile({ avatarUrl: null })
                      .then(() => {
                        updateAvatar(null)
                        toast.show({
                          id: 'avatar-saved',
                          tone: 'success',
                          title: (
                            <LocalizedText ns="accountFeedback">
                              {(text) => text(($) => $.avatarReset)}
                            </LocalizedText>
                          ),
                        })
                      })
                      .catch((failure: unknown) => setAvatarError(describeError(failure)))
                      .finally(() => setOperation(null))
                  }}
                >
                  {accountText(($) => $.welcome.reset)}
                </button>
              )}
              <dl className={styles.identityDetails}>
                <div>
                  <dt>{accountText(($) => $.center.role)}</dt>
                  <dd>
                    {data.user.role === 'ADMIN'
                      ? t(($) => $.header.admin)
                      : t(($) => $.header.user)}
                  </dd>
                </div>
                <div>
                  <dt>{accountText(($) => $.center.joined)}</dt>
                  <dd>{date(data.user.createdAt)}</dd>
                </div>
              </dl>
              <div className={styles.membership}>
                <p>{tierName[data.membership.tier]}</p>
                <Link to="/membership">{accountText(($) => $.center.membership)}</Link>
              </div>
              <details className={styles.accountDetails}>
                <summary>{accountText(($) => $.center.details)}</summary>
                <p>{accountText(($) => $.center.uuid)}</p>
                <p className={styles.uuid}>{data.user.id}</p>
              </details>
            </>
          )}
        </aside>
        <div className={styles.content}>
          {data && (
            <ProfileEditor
              disabled={busy}
              onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
            />
          )}
          <Link className={workspace.linkRow} to="/account">
            <span>
              <strong>{accountText(($) => $.settings.securityLink)}</strong>
              <span>{accountText(($) => $.settings.securityLinkNote)}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </Shell>
  )
}
