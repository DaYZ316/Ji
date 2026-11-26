import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Brand } from '@/shared/ui/Brand'
import { ButtonLink } from '@/shared/ui/Button'
import { TextButtonAnchor } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { ExerciseShowcase } from './ExerciseShowcase'
import { FinishPulseCanvas } from './FinishPulseCanvas'
import { HeroKineticCanvas } from './HeroKineticCanvas'
import styles from './HomePage.module.css'
import { JioAiSection } from './JioAiSection'
import { NutritionProgressSection } from './NutritionProgressSection'
import { TrainingLiveStage } from './TrainingLiveStage'

export function HomePage() {
  const { t } = useTranslation('home')
  const headingReveal = useReveal<HTMLDivElement>()
  const heroStageRef = useRef<HTMLElement>(null)
  const finishStageRef = useRef<HTMLElement>(null)
  const [heroCtaBoosted, setHeroCtaBoosted] = useState(false)
  const [hoveredMetric, setHoveredMetric] = useState<number | null>(null)
  const [pinnedMetric, setPinnedMetric] = useState<number | null>(null)
  const [finishCtaBoosted, setFinishCtaBoosted] = useState(false)
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['q1'])
  const metricAnchorRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeMetric = hoveredMetric ?? pinnedMetric ?? -1

  const marqueeItems = t(($) => $.marquee.items, { returnObjects: true }) as readonly string[]

  const faqItems = [
    { id: 'q1', question: t(($) => $.faq.q1), answer: t(($) => $.faq.a1) },
    { id: 'q2', question: t(($) => $.faq.q2), answer: t(($) => $.faq.a2) },
  ] as const

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const footer = (
    <div className={styles.footer}>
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
        <div className={styles.heroInner}>
          <div ref={headingReveal} className={styles.heading}>
            <h1 id="home-title">
              {t(($) => $.hero.titleFirst)}
              <br />
              {t(($) => $.hero.titleSecondBefore)}
              <span className={styles.titleKeyword}>{t(($) => $.hero.titleKeyword)}</span>
              {t(($) => $.hero.titleSecondAfter)}
            </h1>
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
                value: <AnimatedNumber value={876} duration={640} />,
                unit: t(($) => $.hero.unitExercises),
                label: t(($) => $.hero.kpiExercises),
              },
              {
                value: '4–8',
                unit: t(($) => $.hero.unitMesocycle),
                label: t(($) => $.hero.kpiMesocycle),
              },
              {
                value: <AnimatedNumber value={28} duration={560} />,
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

      <div className={styles.marqueeBand}>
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

      <section id="faq" className={styles.faq} aria-labelledby="faq-title">
        <div className={styles.faqHeader}>
          <h2 id="faq-title">{t(($) => $.faq.title)}</h2>
        </div>
        <div className={styles.questions}>
          {faqItems.map(({ id, question, answer }) => {
            const open = openFaqIds.includes(id)
            return (
              <div key={id} className={styles.faqItem} data-open={open}>
                <h3 className={styles.faqQuestion}>
                  <button
                    id={`faq-trigger-${id}`}
                    type="button"
                    className={styles.faqTrigger}
                    aria-expanded={open}
                    aria-controls={`faq-panel-${id}`}
                    onClick={() => toggleFaq(id)}
                  >
                    <span>{question}</span>
                    <FaqToggle />
                  </button>
                </h3>
                <div
                  id={`faq-panel-${id}`}
                  role="region"
                  aria-labelledby={`faq-trigger-${id}`}
                  className={styles.faqBody}
                  data-open={open}
                  inert={!open || undefined}
                >
                  <div className={styles.faqBodyInner}>
                    <p>{answer}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section ref={finishStageRef} className={styles.cta} aria-labelledby="cta-title">
        <FinishPulseCanvas stageRef={finishStageRef} boosted={finishCtaBoosted} />
        <div className={styles.ctaInner}>
          <span className={styles.ctaEyebrow}>{t(($) => $.cta.eyebrow)}</span>
          <h2 id="cta-title">
            {t(($) => $.cta.titleFirst)}
            <br />
            {t(($) => $.cta.titleSecond)}
          </h2>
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

function FaqToggle() {
  return (
    <span className={styles.toggle} aria-hidden="true">
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      >
        <path d="M8 3.5v9M3.5 8h9" />
      </svg>
    </span>
  )
}
