import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getHealth } from '@/shared/api/health'
import { useAuth } from '@/shared/auth/useAuth'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Brand } from '@/shared/ui/Brand'
import { ButtonLink } from '@/shared/ui/Button'
import { TextButtonAnchor } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { ExerciseShowcase } from './ExerciseShowcase'
import { FinishPulseCanvas } from './FinishPulseCanvas'
import { HeroKineticCanvas } from './HeroKineticCanvas'
import styles from './HomePage.module.css'
import { JioAiSection } from './JioAiSection'
import { NutritionProgressSection } from './NutritionProgressSection'
import { TrainingLiveStage } from './TrainingLiveStage'

type ConnectionState =
  { kind: 'loading' } | { kind: 'ready' } | { kind: 'unavailable'; error: ErrorDescription }

export function HomePage() {
  const auth = useAuth()
  const { t: common } = useTranslation('common')
  const { t } = useTranslation('home')
  const headingReveal = useReveal<HTMLDivElement>()
  const heroStageRef = useRef<HTMLElement>(null)
  const finishStageRef = useRef<HTMLElement>(null)
  const [heroCtaBoosted, setHeroCtaBoosted] = useState(false)
  const [finishCtaBoosted, setFinishCtaBoosted] = useState(false)
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['q1'])
  const [connection, setConnection] = useState<ConnectionState>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setConnection({ kind: 'ready' })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setConnection({
          kind: 'unavailable',
          error:
            error instanceof ApiError && error.status === 503
              ? { kind: 'local', key: 'unavailable' }
              : describeError(error),
        })
      })
    return () => controller.abort()
  }, [])

  const connectionKind = connection.kind
  const loading = connectionKind === 'loading'
  const connectionError = connection.kind === 'unavailable' ? connection.error : undefined
  const status =
    connectionKind === 'ready'
      ? common(($) => $.connection.ready)
      : loading
        ? common(($) => $.connection.loading)
        : common(($) => $.connection.error)
  useStartupTask('home', !loading)
  useErrorNotification(
    'connection',
    connectionKind === 'unavailable' && (auth.status === 'ready' || auth.status === 'anonymous')
      ? connectionError
      : undefined,
  )

  const marqueeItems = t(($) => $.marquee.items, { returnObjects: true }) as readonly string[]

  const faqItems = [
    { id: 'q1', question: t(($) => $.faq.q1), answer: t(($) => $.faq.a1) },
    { id: 'q2', question: t(($) => $.faq.q2), answer: t(($) => $.faq.a2) },
    { id: 'q3', question: t(($) => $.faq.q3), answer: t(($) => $.faq.a3) },
    { id: 'q4', question: t(($) => $.faq.q4), answer: t(($) => $.faq.a4) },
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
          <Link to="/membership">{t(($) => $.membership)}</Link>
        </nav>
      </div>
      <div className={styles.footerBottom}>
        <p>
          © {new Date().getFullYear()} <span lang="zh-CN">迹 Ji</span>
        </p>
        <section
          className={styles.connection}
          aria-labelledby="connection-title"
          lang={getLocale()}
        >
          <div className={styles.connectionSummary}>
            <span id="connection-title">{common(($) => $.connection.title)}</span>
            <p className={styles.status} role={loading ? undefined : 'status'}>
              <span className={styles.dot} data-state={connectionKind} aria-hidden="true" />
              {status}
            </p>
          </div>
        </section>
      </div>
    </div>
  )

  return (
    <Shell contentLang={getLocale()} fullWidth footer={footer} sessionLoadingInContent>
      <section ref={heroStageRef} className={styles.hero} aria-labelledby="home-title">
        <HeroKineticCanvas stageRef={heroStageRef} boosted={heroCtaBoosted} />
        <div className={styles.heroInner}>
          <div ref={headingReveal} className={styles.heading}>
            <span className={styles.heroPill}>
              <span className={styles.heroPillDot} aria-hidden="true" />
              {t(($) => $.hero.eyebrow)}
            </span>
            <h1 id="home-title">
              {t(($) => $.hero.titleFirst)}
              <br />
              <span className={styles.titleAccentWrap}>
                {t(($) => $.hero.titleSecond)}
                <span className={styles.titleAccentBar} aria-hidden="true" />
              </span>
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
            <p className={styles.canvasHint}>{t(($) => $.hero.canvasHint)}</p>
          </div>

          <div className={styles.kpiStrip}>
            <div className={styles.kpiCell}>
              <span className={styles.kpiValueRow}>
                <span className={styles.kpiFigure}>
                  <AnimatedNumber value={876} duration={640} />
                </span>
                <span className={styles.kpiUnit}>{t(($) => $.hero.unitExercises)}</span>
              </span>
              <span className={styles.kpiLabel}>{t(($) => $.hero.kpiExercises)}</span>
            </div>
            <div className={styles.kpiCell}>
              <span className={styles.kpiValueRow}>
                <span className={styles.kpiFigure}>
                  <AnimatedNumber value={0} duration={480} />
                </span>
                <span className={styles.kpiUnit}>{t(($) => $.hero.unitQueue)}</span>
              </span>
              <span className={styles.kpiLabel}>{t(($) => $.hero.kpiQueue)}</span>
            </div>
            <div className={styles.kpiCell}>
              <span className={styles.kpiValueRow}>
                <span className={styles.kpiFigure}>4–8</span>
                <span className={styles.kpiUnit}>{t(($) => $.hero.unitMesocycle)}</span>
              </span>
              <span className={styles.kpiLabel}>{t(($) => $.hero.kpiMesocycle)}</span>
            </div>
            <div className={styles.kpiCell}>
              <span className={styles.kpiValueRow}>
                <span className={styles.kpiFigure}>
                  <AnimatedNumber value={28} duration={560} />
                </span>
                <span className={styles.kpiUnit}>{t(($) => $.hero.unitTdee)}</span>
              </span>
              <span className={styles.kpiLabel}>{t(($) => $.hero.kpiTdee)}</span>
            </div>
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
          <p className={styles.ctaNote}>{t(($) => $.cta.note)}</p>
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
