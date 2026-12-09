import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { Tier } from '@/shared/api/account'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { tierName } from '@/shared/account/labels'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButton } from '@/shared/ui/TextButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useAccountData } from './useAccountData'
import { useAvatarUpload } from './useAvatarUpload'
import { ProfileEditor } from './ProfileEditor'
import { ProfileReveal } from './ProfileReveal'
import { ProfileEntrance } from './profileEntrance'
import { ProfileScoreboard } from './ProfileScoreboard'
import { AccountNavigation } from './AccountNavigation'
import styles from './Profile.module.css'
import workspace from './AccountWorkspace.module.css'

const dayLength = 86400000
const tierLevel: Record<Tier, number> = { FREE: 1, MEMBER: 2, PREMIUM: 3, DIRECT: 4 }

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

// The caption and the particle board share one count so the digits and the text agree.
function JoinedBoard({ createdAt }: { createdAt: string }) {
  const { t } = useTranslation('account')
  const days = useCountUp(joinedDays(createdAt))
  return (
    <>
      <p className={styles.boardCaption}>
        <span className={styles.boardLabel}>{t(($) => $.center.joined)}</span>
        <span className={styles.count}>
          <Trans
            ns="account"
            i18nKey={($) => $.center.joinedDays}
            values={{ days }}
            components={{ value: <span className={styles.figure} /> }}
          />
        </span>
      </p>
      <ProfileScoreboard value={days} />
    </>
  )
}

export function ProfilePage() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const { data, error } = useAccountData()
  const { user } = useCurrentUser()
  const [operation, setOperation] = useState<'profile' | null>(null)
  const [profileReady, setProfileReady] = useState(false)
  const avatar = useAvatarUpload()
  const busy = operation !== null || avatar.busy
  const identity = user?.id === data?.user.id ? user : data?.user
  const displayName = identity?.nickname || identity?.username || ''
  const avatarLabel = identity?.avatarUrl
    ? accountText(($) => $.avatar.change)
    : accountText(($) => $.avatar.upload)
  const ready = (!!data || !!error) && profileReady
  return (
    <Shell wide>
      <div className={`${workspace.heading} ${styles.pageHeading}`}>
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
                <Tooltip content={avatarLabel} side="bottom">
                  <button
                    type="button"
                    className={`${styles.dial} ${styles.avatarButton}`}
                    disabled={busy}
                    aria-label={avatarLabel}
                    onClick={avatar.openPicker}
                  >
                    <span className={styles.avatar}>
                      <Avatar seed={identity?.id} url={identity?.avatarUrl} />
                    </span>
                    <span className={styles.avatarBadge} aria-hidden="true">
                      <svg viewBox="0 0 16 16" fill="none">
                        <path
                          d="M2.5 5.25A1.25 1.25 0 0 1 3.75 4h1.35l.75-1.1a.9.9 0 0 1 .75-.4h2.8a.9.9 0 0 1 .75.4L10.9 4h1.35a1.25 1.25 0 0 1 1.25 1.25v6.5A1.25 1.25 0 0 1 12.25 13h-8.5A1.25 1.25 0 0 1 2.5 11.75v-6.5Z"
                          stroke="currentColor"
                          strokeWidth="1.35"
                          strokeLinejoin="round"
                        />
                        <circle
                          cx="8"
                          cy="8.25"
                          r="2.25"
                          stroke="currentColor"
                          strokeWidth="1.35"
                        />
                      </svg>
                    </span>
                  </button>
                </Tooltip>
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
                  {identity?.avatarUrl && (
                    <div className={styles.avatarResetRow}>
                      <TextButton
                        size="sm"
                        disabled={busy}
                        onClick={() => void avatar.removeAvatar()}
                      >
                        {avatar.removing
                          ? accountText(($) => $.avatar.resetting)
                          : accountText(($) => $.avatar.reset)}
                      </TextButton>
                    </div>
                  )}
                </ProfileReveal>
              </div>
            </div>
            <div className={styles.board}>
              <ProfileReveal
                shape="rectangle"
                placeholder={<span className={styles.boardShimmer} aria-hidden="true" />}
              >
                {ready && data && <JoinedBoard createdAt={data.user.createdAt} />}
              </ProfileReveal>
            </div>
            <ProfileEditor
              onReadyChange={setProfileReady}
              disabled={busy}
              onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
              accountSummary={
                <dl className={styles.tallies}>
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
      {avatar.host}
    </Shell>
  )
}
