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
    {
      tier: 'FREE',
      price: t(($) => $.membership.tiers.FREE.price),
      cycle: t(($) => $.membership.tiers.FREE.cycle),
      summary: t(($) => $.membership.tiers.FREE.summary),
      points: t(($) => $.membership.tiers.FREE.points, { returnObjects: true }),
    },
    {
      tier: 'MEMBER',
      price: t(($) => $.membership.tiers.MEMBER.price),
      cycle: t(($) => $.membership.tiers.MEMBER.cycle),
      summary: t(($) => $.membership.tiers.MEMBER.summary),
      points: t(($) => $.membership.tiers.MEMBER.points, { returnObjects: true }),
    },
    {
      tier: 'PREMIUM',
      price: t(($) => $.membership.tiers.PREMIUM.price),
      cycle: t(($) => $.membership.tiers.PREMIUM.cycle),
      summary: t(($) => $.membership.tiers.PREMIUM.summary),
      points: t(($) => $.membership.tiers.PREMIUM.points, { returnObjects: true }),
    },
    {
      tier: 'DIRECT',
      price: t(($) => $.membership.tiers.DIRECT.price),
      cycle: t(($) => $.membership.tiers.DIRECT.cycle),
      summary: t(($) => $.membership.tiers.DIRECT.summary),
      points: t(($) => $.membership.tiers.DIRECT.points, { returnObjects: true }),
      cautionTitle: t(($) => $.membership.tiers.DIRECT.cautionTitle),
      cautionBody: t(($) => $.membership.tiers.DIRECT.cautionBody),
    },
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
                    : data.membership.tier === 'DIRECT'
                      ? t(($) => $.membership.permanent)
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
          {levels.map((item) => (
            <li key={item.tier} data-current={data?.membership.tier === item.tier || undefined}>
              <div>
                <div className={styles.tierCardHeader}>
                  <div className={styles.tierHeading}>
                    <h3>{tierName(item.tier)}</h3>
                    {data?.membership.tier === item.tier && (
                      <span className={styles.currentLabel}>
                        {t(($) => $.membership.currentLabel)}
                      </span>
                    )}
                  </div>
                  <div className={styles.tierPricing}>
                    <strong className={styles.tierPrice}>{item.price}</strong>
                    <span className={styles.tierCycle}>{item.cycle}</span>
                  </div>
                </div>
                <p className={styles.tierSummaryText}>{item.summary}</p>
                <ul className={styles.tierPoints}>
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              {'cautionTitle' in item && (
                <div className={styles.tierCaution}>
                  <p className={styles.tierCautionTitle}>{item.cautionTitle}</p>
                  <p className={styles.tierCautionBody}>{item.cautionBody}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className={styles.availability}>{t(($) => $.membership.unavailable)}</p>
      </section>
    </Shell>
  )
}
