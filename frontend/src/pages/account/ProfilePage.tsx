import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { Tier } from '@/shared/api/account'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { tierName } from '@/shared/account/labels'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useAccountData } from './useAccountData'
import { ProfileEditor } from './ProfileEditor'
import { ProfileReveal } from './ProfileReveal'
import { ProfileEntrance } from './profileEntrance'
import { AccountNavigation } from './AccountNavigation'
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
      // Match the account strip's entrance at beat 10 (70ms per beat).
      start ??= now + 10 * 70
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const progress = instant ? 1 : Math.max(0, Math.min(1, (now - start) / 900))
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
  const { user } = useCurrentUser()
  const [operation, setOperation] = useState<'profile' | null>(null)
  const [profileReady, setProfileReady] = useState(false)
  const busy = operation !== null
  const identity = user?.id === data?.user.id ? user : data?.user
  const displayName = identity?.nickname || identity?.username || ''
  const ready = (!!data || !!error) && profileReady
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
        <ProfileEntrance value={ready}>
          <div className={styles.hero}>
            <div className={styles.identity}>
              <ProfileReveal beat={2} shape="circle">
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
                    <Avatar seed={identity?.id} url={identity?.avatarUrl} />
                  </span>
                  <span className={styles.hand} />
                </span>
              </ProfileReveal>
              <div className={styles.nameplate}>
                <ProfileReveal
                  beat={3}
                  placeholder={
                    <span className={styles.loadingName}>
                      <Skeleton />
                      <Skeleton />
                    </span>
                  }
                >
                  <h2>{displayName}</h2>
                  <p className={styles.username}>{data?.user.username}</p>
                </ProfileReveal>
              </div>
            </div>
            <ProfileEditor
              onReadyChange={setProfileReady}
              disabled={busy}
              onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
              accountSummary={
                <dl className={styles.tallies}>
                  <div className={styles.tally}>
                    <dt>{accountText(($) => $.center.joined)}</dt>
                    <dd>
                      <ProfileReveal>
                        {ready && data && <JoinedDays createdAt={data.user.createdAt} />}
                      </ProfileReveal>
                    </dd>
                  </div>
                  <div className={styles.tally}>
                    <dt>{accountText(($) => $.center.tier)}</dt>
                    <dd>
                      <ProfileReveal>
                        <span className={styles.reading}>
                          {data
                            ? tierName(data.membership.tier)
                            : accountText(($) => $.profile.unset)}
                        </span>
                        <span
                          className={styles.meter}
                          data-level={data ? tierLevel[data.membership.tier] : undefined}
                          aria-hidden="true"
                        >
                          <span />
                          <span />
                          <span />
                        </span>
                      </ProfileReveal>
                    </dd>
                  </div>
                  <div className={styles.tally}>
                    <dt>{accountText(($) => $.center.role)}</dt>
                    <dd>
                      <ProfileReveal>
                        <span className={styles.reading}>
                          {!data
                            ? accountText(($) => $.profile.unset)
                            : data.user.role === 'ADMIN'
                              ? t(($) => $.header.admin)
                              : t(($) => $.header.user)}
                        </span>
                      </ProfileReveal>
                    </dd>
                  </div>
                </dl>
              }
            />
          </div>
        </ProfileEntrance>
      </div>
    </Shell>
  )
}
