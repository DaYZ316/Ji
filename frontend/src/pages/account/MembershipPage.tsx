import { useTranslation } from 'react-i18next'
import { useAiPlan } from '@/shared/account/aiPlan'
import { statusName, tierName } from '@/shared/account/labels'
import type { Tier } from '@/shared/api/account'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { PageHeader } from '@/shared/layout/PageHeader'
import { Shell } from '@/shared/layout/Shell'
import { date } from '@/shared/lib/date'
import { Accordion } from '@/shared/ui/Accordion'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useAccountData } from './useAccountData'
import styles from './MembershipPage.module.css'

const ALL_TIERS: readonly Tier[] = ['FREE', 'MEMBER', 'PREMIUM', 'DIRECT']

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

export function MembershipPage() {
  const { t } = useTranslation('account')
  const { t: commonText } = useTranslation('common')
  const locale = getLocale()
  const toast = useToast()
  const { data } = useAccountData()
  const plan = useAiPlan(data?.user.id)

  const { ref: gridRef, revealed: gridRevealed } = useRevealState<HTMLUListElement>()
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

  const tiers = [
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
    {
      tier: 'DIRECT' as const,
      recommended: false,
      tag: t(($) => $.membership.tiers.DIRECT.tag),
      price: t(($) => $.membership.tiers.DIRECT.price),
      cycle: t(($) => $.membership.tiers.DIRECT.cycle),
      summary: t(($) => $.membership.tiers.DIRECT.summary),
      primaryQuota: t(($) => $.membership.tiers.DIRECT.primaryQuota),
      primaryQuotaLabel: t(($) => $.membership.tiers.DIRECT.primaryQuotaLabel),
      dailyQuota: t(($) => $.membership.tiers.DIRECT.dailyQuota),
      dailyQuotaLabel: t(($) => $.membership.tiers.DIRECT.dailyQuotaLabel),
      features: t(($) => $.membership.tiers.DIRECT.features, { returnObjects: true }),
      actionLabel: t(($) => $.membership.selectDirect),
    },
  ]

  const comparisonRows = t(($) => $.membership.comparison.rows, { returnObjects: true })
  const faqItems = t(($) => $.membership.faq.items, { returnObjects: true })
  const activeTier = data?.membership.tier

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

        <section className={styles.section} aria-label={t(($) => $.membership.plansAria)}>
          <ul ref={gridRef} className={styles.tierGrid} data-revealed={gridRevealed || undefined}>
            {tiers.map((item, index) => {
              const isCurrent = activeTier === item.tier
              const showStatusLine =
                isCurrent &&
                data &&
                (data.user.role === 'ADMIN' ||
                  Boolean(data.membership.expiresAt) ||
                  item.tier === 'DIRECT' ||
                  (data.membership.status !== 'ACTIVE' && data.membership.status !== 'NONE'))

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
                      <h2>{tierName(item.tier)}</h2>
                      <span className={styles.tierTag}>{item.tag}</span>
                    </div>
                    <div className={styles.badgeCluster}>
                      {isCurrent && (
                        <span className={styles.currentPill}>
                          {t(($) => $.membership.currentLabel)}
                        </span>
                      )}
                      {item.recommended && (
                        <span className={styles.recommendedPill}>
                          {t(($) => $.membership.recommended)}
                        </span>
                      )}
                      {item.tier === 'DIRECT' && !isCurrent && (
                        <span className={styles.parallelPill}>
                          {t(($) => $.membership.parallelBadge)}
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

                  <div className={styles.cardAction}>
                    {isCurrent ? (
                      item.tier === 'DIRECT' ? (
                        <ButtonLink variant="primary" width="full" to="/account#ai">
                          <ArrowButtonContent
                            direction="right"
                            label={t(($) => $.membership.configureChannels)}
                          />
                        </ButtonLink>
                      ) : (
                        <Button variant="secondary" width="full" disabled>
                          {t(($) => $.membership.currentAction)}
                        </Button>
                      )
                    ) : item.tier === 'FREE' ? (
                      <Button variant="secondary" width="full" disabled>
                        {item.actionLabel}
                      </Button>
                    ) : (
                      <Button
                        variant={item.recommended ? 'accent' : 'primary'}
                        width="full"
                        onClick={notifyUnavailable}
                      >
                        <ArrowButtonContent direction="right" label={item.actionLabel} />
                      </Button>
                    )}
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

                  <ul className={styles.featureList}>
                    {item.features.map((feature) => (
                      <li key={feature.label} data-excluded={!feature.included || undefined}>
                        <FeatureGlyph included={feature.included} className={styles.featureIcon} />
                        <span>{feature.label}</span>
                      </li>
                    ))}
                  </ul>

                  {(isCurrent || item.tier === 'DIRECT') && (
                    <div className={styles.cardFooter}>
                      {isCurrent && data && (
                        <div className={styles.currentMeta}>
                          {plan && (
                            <p className={styles.currentMetaPrimary}>
                              {plan.admin
                                ? t(($) => $.membership.adminChannelValue)
                                : !plan.usesPoints
                                  ? t(($) => $.membership.directChannelValue)
                                  : t(($) => $.membership.cardLiveCredits, {
                                      total: formatNumber(plan.totalPoints ?? 0, locale),
                                    })}
                            </p>
                          )}
                          {plan && !plan.admin && plan.usesPoints && (
                            <p className={styles.currentMetaSub}>
                              {plan.tier === 'FREE'
                                ? t(($) => $.membership.pointsBreakdownWelcome, {
                                    base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                                    daily: formatNumber(plan.dailyRemainingPoints, locale),
                                  })
                                : t(($) => $.membership.pointsBreakdownMonthly, {
                                    base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                                    daily: formatNumber(plan.dailyRemainingPoints, locale),
                                  })}
                            </p>
                          )}
                          {showStatusLine && (
                            <p className={styles.currentMetaLine}>
                              {data.user.role === 'ADMIN' && (
                                <span className={styles.adminPill}>
                                  {commonText(($) => $.header.admin)}
                                </span>
                              )}
                              {data.membership.status !== 'ACTIVE' &&
                                data.membership.status !== 'NONE' && (
                                  <span>{statusName(data.membership.status)}</span>
                                )}
                              {data.membership.expiresAt ? (
                                <span>
                                  {t(($) => $.membership.expires, {
                                    date: date(data.membership.expiresAt),
                                  })}
                                </span>
                              ) : item.tier === 'DIRECT' ? (
                                <span>{t(($) => $.membership.permanent)}</span>
                              ) : null}
                            </p>
                          )}
                        </div>
                      )}

                      {item.tier === 'DIRECT' && (
                        <div className={styles.directCaution}>
                          <p className={styles.directCautionTitle}>
                            <CautionGlyph />
                            <span>{t(($) => $.membership.tiers.DIRECT.cautionTitle)}</span>
                          </p>
                          <p className={styles.directCautionBody}>
                            {t(($) => $.membership.tiers.DIRECT.cautionBody)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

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

          <Accordion
            className={styles.faqAccordion}
            items={faqItems.map((item) => ({
              id: item.question,
              title: item.question,
              content: item.answer,
            }))}
          />
        </section>
      </div>
    </Shell>
  )
}
