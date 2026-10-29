import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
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
import styles from './Profile.module.css'
import workspace from './AccountWorkspace.module.css'

const dayLength = 86400000

// Calendar days in the viewer's time zone, counting the registration day as day one.
function joinedDays(createdAt: string) {
  const joined = new Date(createdAt)
  const today = new Date()
  const start = Date.UTC(joined.getFullYear(), joined.getMonth(), joined.getDate())
  const end = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.max(1, Math.round((end - start) / dayLength) + 1)
}

// Scoreboard count-up from zero; reduced motion starts at the final value.
function useCountUp(target: number) {
  const [value, setValue] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0,
  )
  useEffect(() => {
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let start: number | undefined
    function tick(now: number) {
      start ??= now
      const progress = instant ? 1 : Math.min(1, (now - start) / 900)
      setValue(Math.round(target * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

function JoinedDays({ createdAt }: { createdAt: string }) {
  const { t } = useTranslation('account')
  const days = useCountUp(joinedDays(createdAt))
  return (
    <span className={styles.count}>
      <Trans
        t={t}
        i18nKey={($) => $.center.joinedDays}
        values={{ days }}
        components={{ value: <span className={styles.figure} /> }}
      />
    </span>
  )
}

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
      <div className={styles.page}>
        <section className={styles.hero} aria-label={accountText(($) => $.center.identity)}>
          <div className={styles.cover} aria-hidden="true">
            {[1, 2, 3, 4].map((lane) => (
              <span key={lane} className={styles.lane}>
                <span className={styles.laneNumber}>{lane}</span>
              </span>
            ))}
            <span className={styles.runner} />
          </div>
          {data ? (
            <>
              <div className={styles.identity}>
                <span className={styles.avatar} aria-hidden="true">
                  <Avatar name={displayName} url={identity?.avatarUrl} />
                </span>
                <div className={styles.nameplate}>
                  <h2>{displayName}</h2>
                  <p className={styles.username}>{data.user.username}</p>
                </div>
                <div className={styles.avatarActions}>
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
                </div>
              </div>
              <dl className={styles.tallies}>
                <div className={styles.tally}>
                  <dt>{accountText(($) => $.center.joined)}</dt>
                  <dd>
                    <JoinedDays createdAt={data.user.createdAt} />
                    <span className={styles.note}>
                      {accountText(($) => $.center.joinedAt, {
                        date: date(data.user.createdAt),
                      })}
                    </span>
                  </dd>
                </div>
                <div className={styles.tally}>
                  <dt>{accountText(($) => $.center.tier)}</dt>
                  <dd>
                    <span className={styles.reading}>{tierName[data.membership.tier]}</span>
                    <Link className={styles.tallyLink} to="/membership">
                      {accountText(($) => $.center.membership)} <span aria-hidden="true">↗</span>
                    </Link>
                  </dd>
                </div>
                <div className={styles.tally}>
                  <dt>{accountText(($) => $.center.role)}</dt>
                  <dd>
                    <span className={styles.reading}>
                      {data.user.role === 'ADMIN'
                        ? t(($) => $.header.admin)
                        : t(($) => $.header.user)}
                    </span>
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            !error && (
              <div className={styles.pending}>
                <LoadState />
              </div>
            )
          )}
        </section>
        {data && (
          <ProfileEditor
            disabled={busy}
            onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
          />
        )}
        <div className={styles.utilities}>
          <Link className={workspace.linkRow} to="/account">
            <span>
              <strong>{accountText(($) => $.settings.securityLink)}</strong>
              <span>{accountText(($) => $.settings.securityLinkNote)}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
          {data && (
            <details className={styles.accountDetails}>
              <summary>{accountText(($) => $.center.details)}</summary>
              <p>{accountText(($) => $.center.uuid)}</p>
              <p className={styles.uuid}>{data.user.id}</p>
            </details>
          )}
        </div>
      </div>
    </Shell>
  )
}
