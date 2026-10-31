import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { Tier } from '@/shared/api/account'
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
import authStyles from './Account.module.css'
import styles from './Profile.module.css'
import workspace from './AccountWorkspace.module.css'

const dayLength = 86400000
const tierLevel: Record<Tier, number> = { FREE: 1, MEMBER: 2, PREMIUM: 3 }
// Stopwatch bezel: one tick per second, every fifth one a major tick.
const bezelTicks = Array.from({ length: 60 }, (_, index) => index)

// Calendar days in the viewer's time zone, counting the registration day as day one.
function joinedDays(createdAt: string) {
  const joined = new Date(createdAt)
  const today = new Date()
  const start = Date.UTC(joined.getFullYear(), joined.getMonth(), joined.getDate())
  const end = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.max(1, Math.round((end - start) / dayLength) + 1)
}

// Scoreboard count-up from zero, held until the startup curtain lifts; reduced motion starts at the final value.
function useCountUp(target: number) {
  const [value, setValue] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0,
  )
  useEffect(() => {
    const root = document.documentElement
    let frame = 0
    let start: number | undefined
    function tick(now: number) {
      start ??= now
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const progress = instant ? 1 : Math.min(1, (now - start) / 900)
      setValue(Math.round(target * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    function begin() {
      if (root.hasAttribute('data-startup')) return
      observer.disconnect()
      frame = requestAnimationFrame(tick)
    }
    const observer = new MutationObserver(begin)
    observer.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    begin()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [target])
  return value
}

// Outbound arrow that hands off upward like Welcome's GitHub profile link.
function OutArrow() {
  return (
    <span className={styles.outArrow} aria-hidden="true">
      {[0, 1].map((index) => (
        <svg
          key={index}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7 17 17 7M7 7h10v10" />
        </svg>
      ))}
    </span>
  )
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
          {data ? (
            <>
              <div className={styles.identity}>
                <span className={styles.dial} aria-hidden="true">
                  <svg className={styles.bezel} viewBox="0 0 100 100">
                    {bezelTicks.map((index) => (
                      <line
                        key={index}
                        className={index % 5 === 0 ? styles.majorTick : undefined}
                        x1="50"
                        y1="1"
                        x2="50"
                        y2={index % 5 === 0 ? 8 : 5}
                        transform={`rotate(${index * 6} 50 50)`}
                      />
                    ))}
                  </svg>
                  <span className={styles.avatar}>
                    <Avatar name={displayName} url={identity?.avatarUrl} />
                  </span>
                  <span className={styles.hand} />
                </span>
                <div className={styles.nameplate}>
                  <h2>{displayName}</h2>
                  <p className={styles.username}>{data.user.username}</p>
                  <div className={styles.avatarActions}>
                    <button
                      type="button"
                      className={`${authStyles.back} ${styles.inlineBack} ${styles.compactBack}`}
                      disabled
                    >
                      {accountText(($) => $.welcome.upload)}
                    </button>
                    {identity?.avatarUrl && (
                      <button
                        type="button"
                        className={`${authStyles.back} ${styles.inlineBack} ${styles.compactBack}`}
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
                    <span
                      className={styles.meter}
                      data-level={tierLevel[data.membership.tier]}
                      aria-hidden="true"
                    >
                      <span />
                      <span />
                      <span />
                    </span>
                    <Link className={`${styles.tallyLink} ${styles.outLink}`} to="/membership">
                      {accountText(($) => $.center.membership)}
                      <OutArrow />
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
        <div className={styles.utilities} data-ready={!!data || undefined}>
          <Link className={`${workspace.linkRow} ${styles.outLink}`} to="/account">
            <span>
              <strong>{accountText(($) => $.settings.securityLink)}</strong>
              <span>{accountText(($) => $.settings.securityLinkNote)}</span>
            </span>
            <OutArrow />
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
