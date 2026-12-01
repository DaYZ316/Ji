import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { Accordion } from '@/shared/ui/Accordion'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Brand } from '@/shared/ui/Brand'
import { ButtonLink } from '@/shared/ui/Button'
import { TextButtonAnchor } from '@/shared/ui/TextButton'
import { ExerciseShowcase } from './ExerciseShowcase'
import { FinishPulseCanvas } from './FinishPulseCanvas'
import { HeroKineticCanvas } from './HeroKineticCanvas'
import { RollingNumber, SplitHeading } from './HomeMotion'
import styles from './HomePage.module.css'
import { JioAiSection } from './JioAiSection'
import { NutritionProgressSection } from './NutritionProgressSection'
import { TrainingLiveStage } from './TrainingLiveStage'
import { useHomeReveal } from './useHomeReveal'

export function HomePage() {
  const { t } = useTranslation('home')
  const heroReveal = useHomeReveal<HTMLDivElement>({ margin: '0px' })
  const marqueeReveal = useHomeReveal<HTMLDivElement>({ margin: '0px' })
  const faqReveal = useHomeReveal<HTMLElement>()
  const ctaReveal = useHomeReveal<HTMLDivElement>()
  const footerReveal = useHomeReveal<HTMLDivElement>({ margin: '0px' })
  const heroStageRef = useRef<HTMLElement>(null)
  const finishStageRef = useRef<HTMLElement>(null)
  const [heroCtaBoosted, setHeroCtaBoosted] = useState(false)
  const [hoveredMetric, setHoveredMetric] = useState<number | null>(null)
  const [pinnedMetric, setPinnedMetric] = useState<number | null>(null)
  const [finishCtaBoosted, setFinishCtaBoosted] = useState(false)
  const metricAnchorRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeMetric = hoveredMetric ?? pinnedMetric ?? -1

  const marqueeItems = t(($) => $.marquee.items, { returnObjects: true }) as readonly string[]

  const faqItems = [
    { id: 'q1', title: t(($) => $.faq.q1), content: t(($) => $.faq.a1) },
    { id: 'q2', title: t(($) => $.faq.q2), content: t(($) => $.faq.a2) },
  ] as const

  const footer = (
    <div
      ref={footerReveal.ref}
      className={styles.footer}
      data-revealed={footerReveal.revealed ? 'true' : undefined}
    >
      <div className={styles.footerTop}>
        <div className={styles.footerBrand}>
          <Brand />
          <p>{t(($) => $.tagline)}</p>
        </div>
        <nav aria-label={t(($) => $.footer.groupSections)}>
          <h2>{t(($) => $.pageNavigation)}</h2>
          <a href="#training">{t(($) => $.trainingLink)}</a>
          <a href="#exercises">{t(($) => $.exercisesLink)}</a>
          <a href="#nutrition">{t(($) => $.nutritionLink)}</a>
          <a href="#jio">{t(($) => $.jioLink)}</a>
          <a href="#faq">{t(($) => $.faqLink)}</a>
        </nav>
        <nav aria-label={t(($) => $.footer.groupAccount)}>
          <h2>{t(($) => $.accountLinks)}</h2>
          <Link to="/home">{t(($) => $.getStarted)}</Link>
          <Link to="/register">{t(($) => $.createAccount)}</Link>
        </nav>
      </div>
      <div className={styles.footerBottom}>
        <p>
          © {new Date().getFullYear()} <span lang="zh-CN">迹 Ji</span>
        </p>
      </div>
    </div>
  )

  return (
    <Shell contentLang={getLocale()} fullWidth footer={footer} sessionLoadingInContent>
      <section ref={heroStageRef} className={styles.hero} aria-labelledby="home-title">
        <HeroKineticCanvas
          stageRef={heroStageRef}
          boosted={heroCtaBoosted}
          activeMetric={activeMetric}
          metricAnchorRefs={metricAnchorRefs}
        />
        <div
          ref={heroReveal.ref}
          className={styles.heroInner}
          data-revealed={heroReveal.revealed ? 'true' : undefined}
        >
          <div className={styles.heading}>
            <SplitHeading
              as="h1"
              id="home-title"
              active={heroReveal.revealed}
              stepMs={46}
              maxSpanMs={540}
              segments={[
                { text: t(($) => $.hero.titleFirst), breakAfter: true },
                { text: t(($) => $.hero.titleSecondBefore) },
                {
                  text: t(($) => $.hero.titleKeyword),
                  className: styles.titleKeyword,
                  emphasis: true,
                },
                { text: t(($) => $.hero.titleSecondAfter) },
              ]}
            />
            <p className={styles.heroDescription}>{t(($) => $.hero.description)}</p>
            <div className={styles.heroActions}>
              <ButtonLink
                to="/home"
                size="lg"
                onPointerEnter={() => setHeroCtaBoosted(true)}
                onPointerLeave={() => setHeroCtaBoosted(false)}
                onFocus={() => setHeroCtaBoosted(true)}
                onBlur={() => setHeroCtaBoosted(false)}
              >
                <ArrowButtonContent direction="right" label={t(($) => $.hero.primaryCta)} />
              </ButtonLink>
              <TextButtonAnchor className={styles.explore} href="#training">
                {t(($) => $.hero.secondaryCta)}
                <ArrowIcon direction="down" />
              </TextButtonAnchor>
            </div>
          </div>

          <div className={styles.kpiStrip} data-has-active={activeMetric >= 0 || undefined}>
            {[
              {
                value: (
                  <RollingNumber
                    value={876}
                    active={heroReveal.revealed}
                    delay={560}
                    duration={980}
                  />
                ),
                unit: t(($) => $.hero.unitExercises),
                label: t(($) => $.hero.kpiExercises),
              },
              {
                value: (
                  <span className={styles.kpiRange}>
                    <RollingNumber
                      value={4}
                      active={heroReveal.revealed}
                      delay={650}
                      duration={760}
                      spin={false}
                    />
                    <span className={styles.kpiRangeSep}>–</span>
                    <RollingNumber
                      value={8}
                      active={heroReveal.revealed}
                      delay={730}
                      duration={860}
                      spin={false}
                    />
                  </span>
                ),
                unit: t(($) => $.hero.unitMesocycle),
                label: t(($) => $.hero.kpiMesocycle),
              },
              {
                value: (
                  <RollingNumber
                    value={28}
                    active={heroReveal.revealed}
                    delay={740}
                    duration={920}
                  />
                ),
                unit: t(($) => $.hero.unitTdee),
                label: t(($) => $.hero.kpiTdee),
              },
            ].map((metric, index) => (
              <button
                key={metric.label}
                ref={(el) => {
                  metricAnchorRefs.current[index] = el
                }}
                type="button"
                className={styles.kpiAnchor}
                aria-pressed={pinnedMetric === index}
                data-active={activeMetric === index || undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setHoveredMetric(index)
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== 'touch') {
                    setHoveredMetric((prev) => (prev === index ? null : prev))
                  }
                }}
                onFocus={() => setHoveredMetric(index)}
                onBlur={() => setHoveredMetric((prev) => (prev === index ? null : prev))}
                onClick={() => setPinnedMetric((prev) => (prev === index ? null : index))}
              >
                <span className={styles.kpiValueRow}>
                  <span className={styles.kpiFigure}>{metric.value}</span>
                  <span className={styles.kpiUnit}>{metric.unit}</span>
                </span>
                <span className={styles.kpiLabel}>{metric.label}</span>
                <span className={styles.kpiMarker} aria-hidden="true">
                  <span className={styles.kpiMarkerCore} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div
        ref={marqueeReveal.ref}
        className={styles.marqueeBand}
        data-revealed={marqueeReveal.revealed ? 'true' : undefined}
      >
        <div className={styles.marqueeTrack}>
          <div className={styles.marqueeGroup}>
            {marqueeItems.map((item) => (
              <span key={item} className={styles.marqueeItem}>
                <span className={styles.marqueeSlash} aria-hidden="true">
                  /
                </span>
                <span>{item}</span>
              </span>
            ))}
          </div>
          <div className={styles.marqueeGroup} aria-hidden="true">
            {marqueeItems.map((item) => (
              <span key={`dup-${item}`} className={styles.marqueeItem}>
                <span className={styles.marqueeSlash}>/</span>
                <span>{item}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <TrainingLiveStage />
      <ExerciseShowcase />
      <NutritionProgressSection />
      <JioAiSection />

      <section
        ref={faqReveal.ref}
        id="faq"
        className={styles.faq}
        aria-labelledby="faq-title"
        data-revealed={faqReveal.revealed ? 'true' : undefined}
      >
        <div className={styles.faqHeader}>
          <SplitHeading
            as="h2"
            id="faq-title"
            active={faqReveal.revealed}
            stepMs={42}
            maxSpanMs={320}
            segments={[{ text: t(($) => $.faq.title) }]}
          />
        </div>
        <div className={styles.faqAccordion}>
          <Accordion items={faqItems} defaultOpenIds={['q1']} size="lg" />
        </div>
      </section>

      <section ref={finishStageRef} className={styles.cta} aria-labelledby="cta-title">
        <FinishPulseCanvas stageRef={finishStageRef} boosted={finishCtaBoosted} />
        <div
          ref={ctaReveal.ref}
          className={styles.ctaInner}
          data-revealed={ctaReveal.revealed ? 'true' : undefined}
        >
          <span className={styles.ctaEyebrow}>{t(($) => $.cta.eyebrow)}</span>
          <SplitHeading
            as="h2"
            id="cta-title"
            active={ctaReveal.revealed}
            baseDelay={90}
            stepMs={44}
            maxSpanMs={460}
            segments={[
              { text: t(($) => $.cta.titleFirst), breakAfter: true },
              { text: t(($) => $.cta.titleSecond) },
            ]}
          />
          <p className={styles.ctaLead}>{t(($) => $.cta.description)}</p>
          <div className={styles.ctaActions}>
            <ButtonLink
              to="/home"
              size="lg"
              onPointerEnter={() => setFinishCtaBoosted(true)}
              onPointerLeave={() => setFinishCtaBoosted(false)}
              onFocus={() => setFinishCtaBoosted(true)}
              onBlur={() => setFinishCtaBoosted(false)}
            >
              <ArrowButtonContent direction="right" label={t(($) => $.cta.primaryCta)} />
            </ButtonLink>
            <Link
              to="/register"
              className={styles.ctaSecondary}
              onPointerEnter={() => setFinishCtaBoosted(true)}
              onPointerLeave={() => setFinishCtaBoosted(false)}
              onFocus={() => setFinishCtaBoosted(true)}
              onBlur={() => setFinishCtaBoosted(false)}
            >
              {t(($) => $.cta.secondaryCta)}
            </Link>
          </div>
        </div>
      </section>
    </Shell>
  )
}
