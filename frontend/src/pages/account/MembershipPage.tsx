import { useTranslation } from 'react-i18next'
import { useAiPlan } from '@/shared/account/aiPlan'
import { statusName, tierName } from '@/shared/account/labels'
import type { Membership, Tier } from '@/shared/api/account'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { PageHeader } from '@/shared/layout/PageHeader'
import { Shell } from '@/shared/layout/Shell'
import { date } from '@/shared/lib/date'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import { LoadState } from './LoadState'
import { useAccountData } from './useAccountData'
import styles from './MembershipPage.module.css'

const ALL_TIERS: readonly Tier[] = ['FREE', 'MEMBER', 'PREMIUM', 'DIRECT']

function statusTone(status: Membership['status']): 'positive' | 'warning' | 'negative' | undefined {
  switch (status) {
    case 'ACTIVE':
      return 'positive'
    case 'SCHEDULED':
      return 'warning'
    case 'EXPIRED':
    case 'REVOKED':
      return 'negative'
    default:
      return undefined
  }
}

function FeatureGlyph({ included, className }: { included: boolean; className: string }) {
  return (
    <svg
      className={className}
      data-excluded={!included || undefined}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      {included ? (
        <path
          d="M3.5 8.2 6.6 11.3 12.5 4.8"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path d="M4 8h8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      )}
    </svg>
  )
}

function CautionGlyph() {
  return (
    <svg className={styles.cautionIcon} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 5.2v.4M8 7.5v3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function PlusGlyph() {
  return (
    <svg className={styles.faqPlus} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function MembershipPage() {
  const { t } = useTranslation('account')
  const { t: commonText } = useTranslation('common')
  const locale = getLocale()
  const toast = useToast()
  const { data, error } = useAccountData()
  const plan = useAiPlan(data?.user.id)

  const statusReveal = useReveal<HTMLElement>()
  const { ref: officialRef, revealed: officialRevealed } = useRevealState<HTMLUListElement>()
  const { ref: directRef, revealed: directRevealed } = useRevealState<HTMLElement>()
  const comparisonReveal = useReveal<HTMLElement>()
  const faqReveal = useReveal<HTMLElement>()

  function notifyUnavailable() {
    toast.show({
      id: 'membership-unavailable',
      tone: 'info',
      title: t(($) => $.membership.unavailableTitle),
      description: t(($) => $.membership.unavailableDescription),
    })
  }

  const officialTiers = [
    {
      tier: 'FREE' as const,
      recommended: false,
      tag: t(($) => $.membership.tiers.FREE.tag),
      price: t(($) => $.membership.tiers.FREE.price),
      cycle: t(($) => $.membership.tiers.FREE.cycle),
      summary: t(($) => $.membership.tiers.FREE.summary),
      primaryQuota: t(($) => $.membership.tiers.FREE.primaryQuota),
      primaryQuotaLabel: t(($) => $.membership.tiers.FREE.primaryQuotaLabel),
      dailyQuota: t(($) => $.membership.tiers.FREE.dailyQuota),
      dailyQuotaLabel: t(($) => $.membership.tiers.FREE.dailyQuotaLabel),
      features: t(($) => $.membership.tiers.FREE.features, { returnObjects: true }),
      actionLabel: t(($) => $.membership.freeDefaultAction),
    },
    {
      tier: 'MEMBER' as const,
      recommended: false,
      tag: t(($) => $.membership.tiers.MEMBER.tag),
      price: t(($) => $.membership.tiers.MEMBER.price),
      cycle: t(($) => $.membership.tiers.MEMBER.cycle),
      summary: t(($) => $.membership.tiers.MEMBER.summary),
      primaryQuota: t(($) => $.membership.tiers.MEMBER.primaryQuota),
      primaryQuotaLabel: t(($) => $.membership.tiers.MEMBER.primaryQuotaLabel),
      dailyQuota: t(($) => $.membership.tiers.MEMBER.dailyQuota),
      dailyQuotaLabel: t(($) => $.membership.tiers.MEMBER.dailyQuotaLabel),
      features: t(($) => $.membership.tiers.MEMBER.features, { returnObjects: true }),
      actionLabel: t(($) => $.membership.selectGo),
    },
    {
      tier: 'PREMIUM' as const,
      recommended: true,
      tag: t(($) => $.membership.tiers.PREMIUM.tag),
      price: t(($) => $.membership.tiers.PREMIUM.price),
      cycle: t(($) => $.membership.tiers.PREMIUM.cycle),
      summary: t(($) => $.membership.tiers.PREMIUM.summary),
      primaryQuota: t(($) => $.membership.tiers.PREMIUM.primaryQuota),
      primaryQuotaLabel: t(($) => $.membership.tiers.PREMIUM.primaryQuotaLabel),
      dailyQuota: t(($) => $.membership.tiers.PREMIUM.dailyQuota),
      dailyQuotaLabel: t(($) => $.membership.tiers.PREMIUM.dailyQuotaLabel),
      features: t(($) => $.membership.tiers.PREMIUM.features, { returnObjects: true }),
      actionLabel: t(($) => $.membership.selectPlus),
    },
  ]

  const directFeatures = t(($) => $.membership.tiers.DIRECT.features, { returnObjects: true })
  const comparisonRows = t(($) => $.membership.comparison.rows, { returnObjects: true })
  const faqItems = t(($) => $.membership.faq.items, { returnObjects: true })

  const activeTier = data?.membership.tier
  const isDirectCurrent = activeTier === 'DIRECT'

  return (
    <Shell wide>
      <div className={styles.page}>
        <PageHeader
          back={<BackLink to="/profile" label={t(($) => $.membership.account)} />}
          title={t(($) => $.membership.title)}
          description={t(($) => $.membership.description)}
          actions={
            <ButtonLink variant="secondary" width="auto" to="/account#ai">
              <ArrowButtonContent direction="right" label={t(($) => $.membership.manageAi)} />
            </ButtonLink>
          }
        />

        <section
          ref={statusReveal}
          className={styles.statusDock}
          aria-labelledby="membership-status-title"
        >
          <div className={styles.statusIdentity}>
            <span id="membership-status-title" className={styles.statusEyebrow}>
              {t(($) => $.membership.current)}
            </span>
            {!data ? (
              <LoadState error={error} />
            ) : (
              <div className={styles.statusTitleRow}>
                <p className={styles.statusTierName}>{tierName(data.membership.tier)}</p>
                <span className={styles.statusBadge} data-tone={statusTone(data.membership.status)}>
                  {statusName(data.membership.status)}
                </span>
                {data.user.role === 'ADMIN' && (
                  <span className={styles.adminBadge}>{commonText(($) => $.header.admin)}</span>
                )}
              </div>
            )}
            <p className={styles.statusNote}>{t(($) => $.membership.officialSectionNote)}</p>
          </div>

          {data && (
            <div className={styles.statusMetrics}>
              {plan && (
                <div className={styles.balanceStrip}>
                  <span className={styles.balanceLabel}>
                    {plan.usesPoints && !plan.admin
                      ? t(($) => $.membership.pointsBalance)
                      : t(($) => $.membership.channelMode)}
                  </span>
                  <div className={styles.balanceReadout}>
                    {plan.admin ? (
                      <strong className={styles.balanceChannelValue}>
                        {t(($) => $.membership.adminChannelValue)}
                      </strong>
                    ) : !plan.usesPoints ? (
                      <>
                        <strong className={styles.balanceChannelValue}>
                          {t(($) => $.membership.directChannelValue)}
                        </strong>
                        <span className={styles.balanceSub}>
                          {t(($) => $.membership.directChannelSub)}
                        </span>
                      </>
                    ) : (
                      <>
                        <strong className={styles.balanceNumber}>
                          {formatNumber(plan.totalPoints ?? 0, locale)}
                        </strong>
                        <span className={styles.balanceUnit}>
                          {t(($) => $.membership.pointsUnit)}
                        </span>
                        <span className={styles.balanceSub}>
                          {plan.tier === 'FREE'
                            ? t(($) => $.membership.pointsBreakdownWelcome, {
                                base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                                daily: formatNumber(plan.dailyRemainingPoints, locale),
                              })
                            : t(($) => $.membership.pointsBreakdownMonthly, {
                                base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                                daily: formatNumber(plan.dailyRemainingPoints, locale),
                              })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              <dl className={styles.factsGrid}>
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
            </div>
          )}
        </section>

        <section className={styles.section} aria-labelledby="tiers-title">
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="tiers-title">{t(($) => $.membership.officialSectionTitle)}</h2>
              <p>{t(($) => $.membership.officialSectionNote)}</p>
            </div>
          </div>

          <ul
            ref={officialRef}
            className={styles.officialGrid}
            data-revealed={officialRevealed || undefined}
          >
            {officialTiers.map((item, index) => {
              const isCurrent = activeTier === item.tier
              return (
                <li
                  key={item.tier}
                  className={styles.tierCard}
                  data-index={String(index)}
                  data-current={isCurrent || undefined}
                  data-recommended={item.recommended || undefined}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.cardTitleGroup}>
                      <h3>{tierName(item.tier)}</h3>
                      <span className={styles.tierTag}>{item.tag}</span>
                    </div>
                    <div className={styles.badgeCluster}>
                      {isCurrent && (
                        <span className={styles.currentPill}>
                          {t(($) => $.membership.currentLabel)}
                        </span>
                      )}
                      {item.recommended && (
                        <span
                          className={styles.recommendedPill}
                          data-muted={isCurrent || undefined}
                        >
                          {t(($) => $.membership.recommended)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.priceBlock}>
                    <div className={styles.priceLine}>
                      <strong className={styles.priceValue}>{item.price}</strong>
                      <span className={styles.priceCycle}>{item.cycle}</span>
                    </div>
                    <p className={styles.cardSummary}>{item.summary}</p>
                  </div>

                  <dl className={styles.quotaStrip}>
                    <div>
                      <dt>{item.primaryQuotaLabel}</dt>
                      <dd>{item.primaryQuota}</dd>
                    </div>
                    <div>
                      <dt>{item.dailyQuotaLabel}</dt>
                      <dd>{item.dailyQuota}</dd>
                    </div>
                  </dl>

                  <div className={styles.cardAction}>
                    {isCurrent ? (
                      <Button variant="secondary" width="full" disabled>
                        {t(($) => $.membership.currentAction)}
                      </Button>
                    ) : item.tier === 'FREE' ? (
                      <Button variant="secondary" width="full" disabled>
                        {item.actionLabel}
                      </Button>
                    ) : (
                      <Button
                        variant={item.recommended ? 'primary' : 'secondary'}
                        width="full"
                        onClick={notifyUnavailable}
                      >
                        <ArrowButtonContent direction="right" label={item.actionLabel} />
                      </Button>
                    )}
                  </div>

                  <ul className={styles.featureList}>
                    {item.features.map((feature) => (
                      <li key={feature.label} data-excluded={!feature.included || undefined}>
                        <FeatureGlyph included={feature.included} className={styles.featureIcon} />
                        <span>{feature.label}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>

          <article
            ref={directRef}
            className={styles.directPass}
            data-index="3"
            data-revealed={directRevealed || undefined}
            data-current={isDirectCurrent || undefined}
            aria-labelledby="direct-tier-title"
          >
            <div className={styles.directLead}>
              <div className={styles.directHeader}>
                <div className={styles.directTitleRow}>
                  <h3 id="direct-tier-title">{tierName('DIRECT')}</h3>
                  <span className={styles.tierTag}>{t(($) => $.membership.tiers.DIRECT.tag)}</span>
                </div>
                <div className={styles.badgeCluster}>
                  {isDirectCurrent && (
                    <span className={styles.currentPill}>
                      {t(($) => $.membership.currentLabel)}
                    </span>
                  )}
                  <span className={styles.parallelPill}>
                    {t(($) => $.membership.parallelBadge)}
                  </span>
                </div>
              </div>

              <div className={styles.priceBlock}>
                <div className={styles.priceLine}>
                  <strong className={styles.priceValue}>
                    {t(($) => $.membership.tiers.DIRECT.price)}
                  </strong>
                  <span className={styles.priceCycle}>
                    {t(($) => $.membership.tiers.DIRECT.cycle)}
                  </span>
                </div>
                <p className={styles.cardSummary}>{t(($) => $.membership.tiers.DIRECT.summary)}</p>
              </div>

              <div className={styles.directAction}>
                {isDirectCurrent ? (
                  <ButtonLink variant="primary" width="auto" to="/account#ai">
                    <ArrowButtonContent
                      direction="right"
                      label={t(($) => $.membership.configureChannels)}
                    />
                  </ButtonLink>
                ) : (
                  <Button variant="secondary" width="auto" onClick={notifyUnavailable}>
                    <ArrowButtonContent
                      direction="right"
                      label={t(($) => $.membership.selectDirect)}
                    />
                  </Button>
                )}
              </div>
            </div>

            <div className={styles.directDetails}>
              <ul className={styles.featureList}>
                {directFeatures.map((feature) => (
                  <li key={feature.label} data-excluded={!feature.included || undefined}>
                    <FeatureGlyph included={feature.included} className={styles.featureIcon} />
                    <span>{feature.label}</span>
                  </li>
                ))}
              </ul>

              <div className={styles.directCaution}>
                <p className={styles.directCautionTitle}>
                  <CautionGlyph />
                  <span>{t(($) => $.membership.tiers.DIRECT.cautionTitle)}</span>
                </p>
                <p className={styles.directCautionBody}>
                  {t(($) => $.membership.tiers.DIRECT.cautionBody)}
                </p>
              </div>
            </div>
          </article>

          <p className={styles.referenceNote}>{t(($) => $.membership.referenceNote)}</p>
        </section>

        <section
          ref={comparisonReveal}
          className={styles.section}
          aria-labelledby="comparison-title"
        >
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="comparison-title">{t(($) => $.membership.comparison.title)}</h2>
              <p>{t(($) => $.membership.comparison.note)}</p>
            </div>
          </div>

          <div className={styles.comparisonPanel}>
            <div className={styles.tableScroll}>
              <table className={styles.comparisonTable}>
                <thead>
                  <tr>
                    <th scope="col">{t(($) => $.membership.comparison.featureColumn)}</th>
                    {ALL_TIERS.map((tier) => {
                      const isCurrent = activeTier === tier
                      return (
                        <th key={tier} scope="col">
                          <span className={styles.colHeader}>
                            <span>{tierName(tier)}</span>
                            {isCurrent ? (
                              <span className={styles.colBadge} data-current>
                                {t(($) => $.membership.currentLabel)}
                              </span>
                            ) : tier === 'PREMIUM' ? (
                              <span className={styles.colBadge}>
                                {t(($) => $.membership.recommended)}
                              </span>
                            ) : null}
                          </span>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {ALL_TIERS.map((tier) => {
                        const cell = row.values[tier]
                        return (
                          <td key={tier}>
                            {typeof cell === 'boolean' ? (
                              <>
                                <FeatureGlyph included={cell} className={styles.matrixIcon} />
                                <span className={styles.srOnly}>
                                  {cell ? commonText(($) => $.membership.tiers[tier]) : '—'}
                                </span>
                              </>
                            ) : (
                              cell
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section ref={faqReveal} className={styles.faqLayout} aria-labelledby="faq-title">
          <div className={styles.faqHeading}>
            <h2 id="faq-title">{t(($) => $.membership.faq.title)}</h2>
            <p>{t(($) => $.membership.faq.note)}</p>
          </div>

          <div className={styles.faqList}>
            {faqItems.map((item) => (
              <details key={item.question} className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>{item.question}</span>
                  <PlusGlyph />
                </summary>
                <p className={styles.faqAnswer}>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  )
}
