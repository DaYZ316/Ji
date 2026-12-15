import { type KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { announceAiPlanRefresh, useAiPlan } from '@/shared/account/aiPlan'
import { statusName, tierName } from '@/shared/account/labels'
import type { Tier } from '@/shared/api/account'
import { invalidateTags } from '@/shared/api/queryCache'
import { useAuth } from '@/shared/auth/useAuth'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { PageHeader } from '@/shared/layout/PageHeader'
import { Shell } from '@/shared/layout/Shell'
import { date } from '@/shared/lib/date'
import { Accordion } from '@/shared/ui/Accordion'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'
import { TextButton } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { RedeemCodeDialog, type RedeemCodeMode } from '@/shared/account/RedeemCodeDialog'
import { useAccountData } from './useAccountData'
import styles from './MembershipPage.module.css'

const ALL_TIERS: readonly Tier[] = ['FREE', 'MEMBER', 'PREMIUM', 'DIRECT']

const SUPPORTED_PROVIDER_KEYS = [
  'openai',
  'anthropic',
  'deepseek',
  'bailian',
  'bailianIntl',
  'siliconflow',
  'zhipu',
  'kimi',
  'kimiIntl',
  'minimax',
  'minimaxIntl',
  'openrouter',
  'opencodeZen',
  'opencodeGo',
] as const

const SUPPORTED_PROTOCOLS = [
  'OpenAI Chat Completions',
  'OpenAI Responses',
  'Anthropic Messages',
] as const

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

function DirectConfirmDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation('account')
  const { t: aiText } = useTranslation('ai')
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [closing, setClosing] = useState(false)

  const finishClose = useCallback(() => {
    setClosing(false)
    onClose()
  }, [onClose])

  const beginClose = useCallback(() => {
    if (closing) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finishClose()
      return
    }
    setClosing(true)
  }, [closing, finishClose])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  if (typeof document === 'undefined' || !open) return null

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-closing={closing || undefined}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onAnimationEnd={(event) => {
        if (event.target === dialog.current && closing) {
          finishClose()
        }
      }}
      onClick={(event) => {
        if (event.target === dialog.current) beginClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        beginClose()
      }}
    >
      <div className={styles.dialogTop}>
        <div className={styles.dialogIdentity}>
          <span className={styles.dialogBadge}>{t(($) => $.membership.directDialog.badge)}</span>
          <span className={styles.dialogPricePill}>
            {t(($) => $.membership.directDialog.priceBadge)}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          shape="circle"
          size="sm"
          aria-label={t(($) => $.membership.directDialog.close)}
          onClick={beginClose}
        >
          <CloseIcon />
        </Button>
      </div>

      <h2 id={titleId} className={styles.dialogTitle}>
        {t(($) => $.membership.directDialog.title)}
      </h2>

      <div id={descriptionId} className={styles.dialogNotice}>
        <CautionGlyph />
        <p>{t(($) => $.membership.directDialog.description)}</p>
      </div>

      <div className={styles.dialogSection}>
        <p className={styles.dialogSectionLabel}>
          {t(($) => $.membership.directDialog.channelsLabel)}
        </p>
        <ul className={styles.channelList}>
          {SUPPORTED_PROVIDER_KEYS.map((key) => (
            <li key={key}>{aiText(($) => $.providerNames[key])}</li>
          ))}
          <li className={styles.channelCustom}>
            {t(($) => $.membership.directDialog.customChannel)}
          </li>
        </ul>
      </div>

      <div className={styles.dialogSection}>
        <p className={styles.dialogSectionLabel}>
          {t(($) => $.membership.directDialog.protocolsLabel)}
        </p>
        <ul className={styles.protocolList}>
          {SUPPORTED_PROTOCOLS.map((protocol) => (
            <li key={protocol}>{protocol}</li>
          ))}
        </ul>
      </div>

      <div className={styles.dialogActions}>
        <TextButton autoFocus onClick={beginClose}>
          {t(($) => $.membership.directDialog.cancel)}
        </TextButton>
        <Button
          variant="accent"
          width="auto"
          onClick={() => {
            setClosing(false)
            onClose()
            onConfirm()
          }}
        >
          <ArrowButtonContent
            direction="right"
            label={t(($) => $.membership.directDialog.confirm)}
          />
        </Button>
      </div>
    </dialog>,
    document.body,
  )
}

export function MembershipPage() {
  const { t } = useTranslation('account')
  const { t: commonText } = useTranslation('common')
  const locale = getLocale()
  const toast = useToast()
  const auth = useAuth()
  const signedIn = auth.status === 'ready'
  const { data } = useAccountData(signedIn)
  const plan = useAiPlan(signedIn ? data?.user.id : undefined)
  const [directDialogOpen, setDirectDialogOpen] = useState(false)
  const [redeemState, setRedeemState] = useState<{
    mode: RedeemCodeMode
    allowModeSwitch?: boolean
    suggestedTier?: Tier
    suggestedPackPoints?: number
    initialConfirmSwitch?: boolean
  } | null>(null)
  const [selectedCompareTier, setSelectedCompareTier] = useState<Tier | null>(null)
  const compareTabIdPrefix = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const { ref: gridRef, revealed: gridRevealed } = useRevealState<HTMLUListElement>()
  const packsReveal = useReveal<HTMLElement>()
  const comparisonReveal = useReveal<HTMLElement>()
  const faqReveal = useReveal<HTMLElement>()

  function openRedeem(suggestedTier?: Tier, initialConfirmSwitch = false) {
    setRedeemState({
      mode: 'membership',
      allowModeSwitch: !suggestedTier,
      suggestedTier,
      initialConfirmSwitch,
    })
  }

  function openPointRedeem(suggestedPackPoints?: number) {
    setRedeemState({
      mode: 'points',
      allowModeSwitch: !suggestedPackPoints,
      suggestedPackPoints,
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

  const directTier = {
    tier: 'DIRECT' as const,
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
  }

  const creditPacks = [
    {
      id: 'starter' as const,
      recommended: false,
      pointsAmount: 3000,
      tag: t(($) => $.membership.packs.items.starter.tag),
      title: t(($) => $.membership.packs.items.starter.title),
      price: t(($) => $.membership.packs.items.starter.price),
      cycle: t(($) => $.membership.packs.items.starter.cycle),
      pointsLabel: t(($) => $.membership.packs.items.starter.pointsLabel),
      summary: t(($) => $.membership.packs.items.starter.summary),
    },
    {
      id: 'standard' as const,
      recommended: true,
      pointsAmount: 10000,
      tag: t(($) => $.membership.packs.items.standard.tag),
      title: t(($) => $.membership.packs.items.standard.title),
      price: t(($) => $.membership.packs.items.standard.price),
      cycle: t(($) => $.membership.packs.items.standard.cycle),
      pointsLabel: t(($) => $.membership.packs.items.standard.pointsLabel),
      summary: t(($) => $.membership.packs.items.standard.summary),
    },
    {
      id: 'bulk' as const,
      recommended: false,
      pointsAmount: 30000,
      tag: t(($) => $.membership.packs.items.bulk.tag),
      title: t(($) => $.membership.packs.items.bulk.title),
      price: t(($) => $.membership.packs.items.bulk.price),
      cycle: t(($) => $.membership.packs.items.bulk.cycle),
      pointsLabel: t(($) => $.membership.packs.items.bulk.pointsLabel),
      summary: t(($) => $.membership.packs.items.bulk.summary),
    },
  ]

  const comparisonRows = t(($) => $.membership.comparison.rows, { returnObjects: true })
  const faqItems = t(($) => $.membership.faq.items, { returnObjects: true })
  const activeTier = signedIn ? data?.membership.tier : undefined
  const compareTier: Tier = selectedCompareTier ?? activeTier ?? 'PREMIUM'
  const compareTierIndex = ALL_TIERS.indexOf(compareTier)
  const tierMeta: Record<Tier, { price: string; cycle: string; recommended?: boolean }> = {
    FREE: { price: officialTiers[0].price, cycle: officialTiers[0].cycle },
    MEMBER: { price: officialTiers[1].price, cycle: officialTiers[1].cycle },
    PREMIUM: {
      price: officialTiers[2].price,
      cycle: officialTiers[2].cycle,
      recommended: officialTiers[2].recommended,
    },
    DIRECT: { price: directTier.price, cycle: directTier.cycle },
  }
  const activeCompareMeta = tierMeta[compareTier]

  function renderTierAction(tier: Tier) {
    if (tier === 'FREE') {
      if (activeTier === 'FREE') {
        return (
          <Button variant="secondary" width="full" disabled>
            {t(($) => $.membership.currentAction)}
          </Button>
        )
      }
      if (signedIn) {
        return (
          <Button variant="secondary" width="full" disabled>
            {t(($) => $.membership.freeDefaultAction)}
          </Button>
        )
      }
      return (
        <ButtonLink variant="secondary" width="full" to="/register?returnTo=%2Fmembership">
          <ArrowButtonContent direction="right" label={t(($) => $.membership.startFree)} />
        </ButtonLink>
      )
    }

    if (tier === 'DIRECT') {
      if (activeTier === 'DIRECT') {
        return (
          <ButtonLink variant="primary" width="full" to="/account#ai">
            <ArrowButtonContent
              direction="right"
              label={t(($) => $.membership.configureChannels)}
            />
          </ButtonLink>
        )
      }
      if (!signedIn) {
        return (
          <ButtonLink variant="primary" width="full" to="/login?returnTo=%2Fmembership">
            <ArrowButtonContent direction="right" label={t(($) => $.membership.selectDirect)} />
          </ButtonLink>
        )
      }
      return (
        <Button variant="primary" width="full" onClick={() => setDirectDialogOpen(true)}>
          <ArrowButtonContent direction="right" label={t(($) => $.membership.selectDirect)} />
        </Button>
      )
    }

    const label =
      tier === 'PREMIUM' ? t(($) => $.membership.selectPlus) : t(($) => $.membership.selectGo)
    const variant = tier === 'PREMIUM' ? 'accent' : 'primary'

    if (activeTier === tier) {
      return (
        <Button variant="secondary" width="full" disabled>
          {t(($) => $.membership.currentAction)}
        </Button>
      )
    }
    if (!signedIn) {
      return (
        <ButtonLink variant={variant} width="full" to="/login?returnTo=%2Fmembership">
          <ArrowButtonContent direction="right" label={label} />
        </ButtonLink>
      )
    }
    return (
      <Button variant={variant} width="full" onClick={() => openRedeem(tier)}>
        <ArrowButtonContent direction="right" label={label} />
      </Button>
    )
  }

  function handleCompareTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | undefined
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % ALL_TIERS.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + ALL_TIERS.length) % ALL_TIERS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = ALL_TIERS.length - 1
    }
    if (nextIndex === undefined) return
    event.preventDefault()
    setSelectedCompareTier(ALL_TIERS[nextIndex])
    tabRefs.current[nextIndex]?.focus()
  }

  function renderCurrentFooter(tier: Tier) {
    if (activeTier !== tier || !data) return null
    const showStatusLine =
      data.user.role === 'ADMIN' ||
      Boolean(data.membership.expiresAt) ||
      tier === 'DIRECT' ||
      (data.membership.status !== 'ACTIVE' && data.membership.status !== 'NONE')

    return (
      <div className={styles.cardFooter}>
        <div className={styles.currentMeta}>
          {plan && (
            <p className={styles.currentMetaPrimary}>
              {plan.admin
                ? t(($) => $.membership.adminChannelValue)
                : t(($) => $.membership.cardLiveCredits, {
                    total: formatNumber(plan.totalPoints ?? 0, locale),
                  })}
            </p>
          )}
          {plan && !plan.admin && plan.usesPoints && (
            <p className={styles.currentMetaSub}>
              {!plan.periodEnd
                ? plan.tier === 'DIRECT'
                  ? t(($) => $.membership.pointsBreakdownDirect, {
                      base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                      daily: formatNumber(plan.dailyRemainingPoints, locale),
                    })
                  : t(($) => $.membership.pointsBreakdownWelcome, {
                      base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                      daily: formatNumber(plan.dailyRemainingPoints, locale),
                    })
                : t(($) => $.membership.pointsBreakdownCycle, {
                    base: formatNumber(plan.baseRemainingPoints ?? 0, locale),
                    daily: formatNumber(plan.dailyRemainingPoints, locale),
                  })}
              {plan.topupRemainingPoints > 0 &&
                ` · ${t(($) => $.membership.pointsBreakdownTopup, {
                  topup: formatNumber(plan.topupRemainingPoints, locale),
                })}`}
            </p>
          )}
          {showStatusLine && (
            <p className={styles.currentMetaLine}>
              {data.user.role === 'ADMIN' && (
                <span className={styles.adminPill}>{commonText(($) => $.header.admin)}</span>
              )}
              {data.membership.status !== 'ACTIVE' && data.membership.status !== 'NONE' && (
                <span>{statusName(data.membership.status)}</span>
              )}
              {data.membership.expiresAt ? (
                <span>
                  {t(($) => $.membership.expires, {
                    date: date(data.membership.expiresAt),
                  })}
                </span>
              ) : tier === 'DIRECT' ? (
                <span>{t(($) => $.membership.permanent)}</span>
              ) : null}
            </p>
          )}
        </div>
      </div>
    )
  }

  const isDirectCurrent = activeTier === 'DIRECT'

  return (
    <Shell wide publicHeader sessionLoadingInContent>
      <div className={styles.page}>
        <PageHeader
          back={
            signedIn ? (
              <BackLink to="/profile" label={t(($) => $.membership.account)} />
            ) : (
              <BackLink to="/" label={t(($) => $.backHome)} />
            )
          }
          title={t(($) => $.membership.title)}
          description={t(($) => $.membership.description)}
          actions={
            signedIn ? (
              <div className={styles.headerActions}>
                <Button variant="primary" width="auto" onClick={() => openRedeem()}>
                  {t(($) => $.membership.redeemAction)}
                </Button>
                <ButtonLink variant="secondary" width="auto" to="/account#ai">
                  <ArrowButtonContent direction="right" label={t(($) => $.membership.manageAi)} />
                </ButtonLink>
              </div>
            ) : (
              <ButtonLink variant="secondary" width="auto" to="/login?returnTo=%2Fmembership">
                <ArrowButtonContent direction="right" label={t(($) => $.membership.signInToView)} />
              </ButtonLink>
            )
          }
        />

        <section className={styles.section} aria-label={t(($) => $.membership.plansAria)}>
          <ul ref={gridRef} className={styles.tierGrid} data-revealed={gridRevealed || undefined}>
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
                    </div>
                  </div>

                  <div className={styles.priceBlock}>
                    <div className={styles.priceLine}>
                      <strong className={styles.priceValue}>{item.price}</strong>
                      <span className={styles.priceCycle}>{item.cycle}</span>
                    </div>
                    <p className={styles.cardSummary}>{item.summary}</p>
                  </div>

                  <div className={styles.cardAction}>{renderTierAction(item.tier)}</div>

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

                  {renderCurrentFooter(item.tier)}
                </li>
              )
            })}

            <li
              className={styles.tierCard}
              data-index="3"
              data-current={isDirectCurrent || undefined}
            >
              <div className={styles.cardTop}>
                <div className={styles.cardTitleGroup}>
                  <h2>{tierName('DIRECT')}</h2>
                  <span className={styles.tierTag}>{directTier.tag}</span>
                </div>
                <div className={styles.badgeCluster}>
                  {isDirectCurrent ? (
                    <span className={styles.currentPill}>
                      {t(($) => $.membership.currentLabel)}
                    </span>
                  ) : (
                    <span className={styles.parallelPill}>
                      {t(($) => $.membership.parallelBadge)}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.priceBlock}>
                <div className={styles.priceLine}>
                  <strong className={styles.priceValue}>{directTier.price}</strong>
                  <span className={styles.priceCycle}>{directTier.cycle}</span>
                </div>
                <p className={styles.cardSummary}>{directTier.summary}</p>
              </div>

              <div className={styles.cardAction}>{renderTierAction('DIRECT')}</div>

              <dl className={styles.quotaStrip}>
                <div>
                  <dt>{directTier.primaryQuotaLabel}</dt>
                  <dd>{directTier.primaryQuota}</dd>
                </div>
                <div>
                  <dt>{directTier.dailyQuotaLabel}</dt>
                  <dd>{directTier.dailyQuota}</dd>
                </div>
              </dl>

              <div className={styles.directCaution}>
                <p className={styles.directCautionTitle}>
                  <CautionGlyph />
                  <span>{t(($) => $.membership.tiers.DIRECT.cautionTitle)}</span>
                </p>
                <p className={styles.directCautionBody}>
                  {t(($) => $.membership.tiers.DIRECT.cautionBody)}
                </p>
              </div>

              <ul className={styles.featureList}>
                {directTier.features.map((feature) => (
                  <li key={feature.label} data-excluded={!feature.included || undefined}>
                    <FeatureGlyph included={feature.included} className={styles.featureIcon} />
                    <span>{feature.label}</span>
                  </li>
                ))}
              </ul>

              {renderCurrentFooter('DIRECT')}
            </li>
          </ul>

          <p className={styles.referenceNote}>{t(($) => $.membership.referenceNote)}</p>
        </section>

        <section ref={packsReveal} className={styles.section} aria-labelledby="credit-packs-title">
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="credit-packs-title">{t(($) => $.membership.packs.title)}</h2>
              <p>{t(($) => $.membership.packs.note)}</p>
            </div>
            {signedIn && !plan?.admin && (
              <Button variant="secondary" width="auto" onClick={() => openPointRedeem()}>
                {t(($) => $.membership.packs.redeemButton)}
              </Button>
            )}
          </div>

          <ul className={styles.packGrid}>
            {creditPacks.map((pack) => (
              <li
                key={pack.id}
                className={styles.packCard}
                data-recommended={pack.recommended || undefined}
              >
                <div className={styles.cardTop}>
                  <div className={styles.cardTitleGroup}>
                    <h3>{pack.title}</h3>
                    <span className={styles.tierTag}>{pack.tag}</span>
                  </div>
                  <div className={styles.badgeCluster}>
                    {pack.recommended ? (
                      <span className={styles.recommendedPill}>
                        {t(($) => $.membership.recommended)}
                      </span>
                    ) : (
                      <span className={styles.parallelPill}>
                        {t(($) => $.membership.packs.permanentBadge)}
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.priceBlock}>
                  <div className={styles.priceLine}>
                    <strong className={styles.priceValue}>{pack.price}</strong>
                    <span className={styles.priceCycle}>{pack.cycle}</span>
                  </div>
                  <p className={styles.packPoints}>{pack.pointsLabel}</p>
                  <p className={styles.packSummary}>{pack.summary}</p>
                </div>

                <div className={styles.cardAction}>
                  {!signedIn ? (
                    <ButtonLink
                      variant={pack.recommended ? 'accent' : 'primary'}
                      width="full"
                      to="/login?returnTo=%2Fmembership"
                    >
                      <ArrowButtonContent
                        direction="right"
                        label={t(($) => $.membership.packs.redeemAction)}
                      />
                    </ButtonLink>
                  ) : plan?.admin ? (
                    <Button variant="secondary" width="full" disabled>
                      {t(($) => $.membership.packs.adminNotNeeded)}
                    </Button>
                  ) : (
                    <Button
                      variant={pack.recommended ? 'accent' : 'primary'}
                      width="full"
                      onClick={() => openPointRedeem(pack.pointsAmount)}
                    >
                      <ArrowButtonContent
                        direction="right"
                        label={t(($) => $.membership.packs.redeemAction)}
                      />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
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

          <div className={`${styles.comparisonPanel} ${styles.comparisonDesktop}`}>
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

          <div className={styles.comparisonMobile}>
            <div
              className={styles.mobileComparePanel}
              role="tabpanel"
              id={`${compareTabIdPrefix}-panel`}
              aria-labelledby={`${compareTabIdPrefix}-tab-${compareTier}`}
            >
              <div className={styles.mobileCompareHeader}>
                <div className={styles.mobileCompareIdentity}>
                  <h3>{tierName(compareTier)}</h3>
                  {activeTier === compareTier ? (
                    <span className={styles.currentPill}>
                      {t(($) => $.membership.currentLabel)}
                    </span>
                  ) : activeCompareMeta.recommended ? (
                    <span className={styles.recommendedPill}>
                      {t(($) => $.membership.recommended)}
                    </span>
                  ) : compareTier === 'DIRECT' ? (
                    <span className={styles.parallelPill}>
                      {t(($) => $.membership.parallelBadge)}
                    </span>
                  ) : null}
                </div>
                <div className={styles.mobileComparePrice}>
                  <strong className={styles.mobileCompareFigure}>{activeCompareMeta.price}</strong>
                  <span className={styles.priceCycle}>{activeCompareMeta.cycle}</span>
                </div>
              </div>

              <dl key={compareTier} className={styles.mobileCompareList}>
                {comparisonRows.map((row) => {
                  const cell = row.values[compareTier]
                  return (
                    <div key={row.label} className={styles.mobileCompareRow}>
                      <dt>{row.label}</dt>
                      <dd>
                        {typeof cell === 'boolean' ? (
                          <span
                            className={styles.mobileCompareBool}
                            data-excluded={!cell || undefined}
                          >
                            <FeatureGlyph included={cell} className={styles.matrixIcon} />
                            <span>
                              {cell
                                ? t(($) => $.membership.comparison.included)
                                : t(($) => $.membership.comparison.notIncluded)}
                            </span>
                          </span>
                        ) : (
                          cell
                        )}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </div>

            <div className={styles.mobileCompareDock}>
              <div
                className={styles.mobileTierTabs}
                role="tablist"
                aria-label={t(($) => $.membership.comparison.mobileSwitchLabel)}
                data-active-index={String(compareTierIndex)}
              >
                <span className={styles.mobileTierThumb} aria-hidden="true" />
                {ALL_TIERS.map((tier, index) => {
                  const selected = tier === compareTier
                  return (
                    <button
                      key={tier}
                      ref={(node) => {
                        tabRefs.current[index] = node
                      }}
                      id={`${compareTabIdPrefix}-tab-${tier}`}
                      type="button"
                      role="tab"
                      className={styles.mobileTierTab}
                      aria-selected={selected}
                      aria-controls={`${compareTabIdPrefix}-panel`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setSelectedCompareTier(tier)}
                      onKeyDown={(event) => handleCompareTabKeyDown(event, index)}
                    >
                      {tierName(tier)}
                    </button>
                  )
                })}
              </div>
              <div className={styles.mobileDockAction}>{renderTierAction(compareTier)}</div>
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
            defaultOpenIds={['faq-0']}
            multiple={false}
            items={faqItems.map((item, index) => ({
              id: `faq-${index}`,
              title: item.question,
              content: item.answer,
            }))}
          />
        </section>
      </div>

      <DirectConfirmDialog
        open={directDialogOpen}
        onClose={() => setDirectDialogOpen(false)}
        onConfirm={() => openRedeem('DIRECT', true)}
      />

      {redeemState && (
        <RedeemCodeDialog
          open
          initialMode={redeemState.mode}
          allowModeSwitch={redeemState.allowModeSwitch}
          suggestedTier={redeemState.suggestedTier}
          suggestedPackPoints={redeemState.suggestedPackPoints}
          initialConfirmSwitch={redeemState.initialConfirmSwitch}
          onClose={() => setRedeemState(null)}
          onRedeemed={(membership) => {
            invalidateTags(['account', 'account:membership'])
            window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
            announceAiPlanRefresh()
            setRedeemState(null)
            toast.show({
              id: 'membership-redeemed',
              tone: 'success',
              title: t(($) => $.membership.redeemSuccessTitle, {
                tier: tierName(membership.tier),
              }),
              description: membership.expiresAt
                ? t(($) => $.membership.redeemSuccessExpires, {
                    date: date(membership.expiresAt),
                  })
                : t(($) => $.membership.redeemSuccessPermanent),
            })
          }}
          onPointsRedeemed={(result) => {
            invalidateTags(['account', 'account:ai-plan'])
            window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
            announceAiPlanRefresh(result.plan)
            setRedeemState(null)
            toast.show({
              id: 'points-redeemed',
              tone: 'success',
              title: t(($) => $.membership.redeemPointsSuccessTitle, {
                points: formatNumber(result.grantedPoints, locale),
              }),
              description: t(($) => $.membership.redeemPointsSuccessBody, {
                total: formatNumber(result.plan.totalPoints ?? result.grantedPoints, locale),
              }),
            })
          }}
        />
      )}
    </Shell>
  )
}
