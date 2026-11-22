import { useTranslation } from 'react-i18next'
import { statusName, tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import { Shell } from '@/shared/layout/Shell'
import { ButtonLink } from '@/shared/ui/Button'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './AccountWorkspace.module.css'

export function MembershipPage() {
  const { t } = useTranslation('account')
  const { t: commonText } = useTranslation('common')
  const { data, error } = useAccountData()
  const headingReveal = useReveal<HTMLDivElement>()
  const summaryReveal = useReveal<HTMLElement>()
  const levelsReveal = useReveal<HTMLElement>()
  const levels = [
    ['FREE', t(($) => $.membership.freeNote)],
    ['MEMBER', t(($) => $.membership.memberNote)],
    ['PREMIUM', t(($) => $.membership.premiumNote)],
  ] as const
  return (
    <Shell wide>
      <div ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.membership.title)}</h1>
          <p>{t(($) => $.membership.description)}</p>
        </div>
        <ButtonLink variant="outline" width="auto" to="/profile">
          {t(($) => $.membership.account)}
        </ButtonLink>
      </div>
      <section
        ref={summaryReveal}
        className={styles.membershipSummary}
        aria-labelledby="membership-title"
      >
        <div className={styles.tierSummary}>
          <h2 id="membership-title">{t(($) => $.membership.current)}</h2>
          {!data ? (
            <LoadState error={error} />
          ) : (
            <p className={styles.tierName}>{tierName(data.membership.tier)}</p>
          )}
          <p>{t(($) => $.membership.currentNote)}</p>
        </div>
        {data && (
          <dl className={styles.subscriptionFacts}>
            <div>
              <dt>{t(($) => $.membership.role)}</dt>
              <dd>
                {data.user.role === 'ADMIN'
                  ? commonText(($) => $.header.admin)
                  : commonText(($) => $.header.user)}
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.membership.status)}</dt>
              <dd>{statusName(data.membership.status)}</dd>
            </div>
            {data.membership.subscriptionTier && (
              <div>
                <dt>{t(($) => $.membership.subscription)}</dt>
                <dd>{tierName(data.membership.subscriptionTier)}</dd>
              </div>
            )}
            {data.membership.startsAt && (
              <div>
                <dt>{t(($) => $.membership.starts)}</dt>
                <dd>{date(data.membership.startsAt)}</dd>
              </div>
            )}
            {data.membership.startsAt && (
              <div>
                <dt>{t(($) => $.membership.expires)}</dt>
                <dd>
                  {data.membership.expiresAt
                    ? date(data.membership.expiresAt)
                    : t(($) => $.membership.noExpiry)}
                </dd>
              </div>
            )}
          </dl>
        )}
      </section>
      <section ref={levelsReveal} className={styles.homeSection} aria-labelledby="tiers-title">
        <div className={styles.sectionHeading}>
          <h2 id="tiers-title">{t(($) => $.membership.levels)}</h2>
          <p>{t(($) => $.membership.levelsNote)}</p>
        </div>
        <ul className={styles.levels}>
          {levels.map(([tier, description]) => (
            <li key={tier} data-current={data?.membership.tier === tier || undefined}>
              <div>
                <h3>{tierName(tier)}</h3>
                <p>{description}</p>
              </div>
              {data?.membership.tier === tier && (
                <span className={styles.currentLabel}>{t(($) => $.membership.currentLabel)}</span>
              )}
            </li>
          ))}
        </ul>
        <p className={styles.availability}>{t(($) => $.membership.unavailable)}</p>
      </section>
    </Shell>
  )
}
