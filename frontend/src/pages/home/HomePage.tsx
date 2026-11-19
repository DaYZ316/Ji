import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { TextButtonAnchor } from '@/shared/ui/TextButton'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { Link } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { useEffect, useState } from 'react'
import { ApiError, describeError } from '@/shared/api/client'
import { getHealth } from '@/shared/api/health'
import { Brand } from '@/shared/ui/Brand'
import { HistoryConcept, NutritionConcept, OverviewConcept, TrainingConcept } from './HomeConcepts'
import styles from './HomePage.module.css'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useReveal } from '@/shared/ui/reveal/useReveal'

type ConnectionState =
  { kind: 'loading' } | { kind: 'ready' } | { kind: 'unavailable'; error: ErrorDescription }

export function HomePage() {
  const auth = useAuth()
  const { t: common } = useTranslation('common')
  const { t } = useTranslation('home')
  const headingReveal = useReveal<HTMLDivElement>()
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
  const footer = (
    <div className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.footerBrand}>
          <Brand />
          <p>{t(($) => $.tagline)}</p>
        </div>
        <nav aria-label={t(($) => $.pageNavigation)}>
          <h2>{t(($) => $.pageNavigation)}</h2>
          <a href="#training">{t(($) => $.trainingLink)}</a>
          <a href="#possibilities">{t(($) => $.recordsLink)}</a>
          <a href="#faq">{t(($) => $.faqLink)}</a>
        </nav>
        <nav aria-label={t(($) => $.accountLinks)}>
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
      <section className={styles.hero} aria-labelledby="home-title">
        <div ref={headingReveal} className={styles.heading}>
          <h1 id="home-title">
            {t(($) => $.heroFirst)}
            <br />
            {t(($) => $.heroSecond)}
          </h1>
          <p className={styles.heroDescription}>{t(($) => $.heroDescription)}</p>
          <div className={styles.heroActions}>
            <ButtonLink to="/home">
              <ArrowButtonContent direction="right" label={t(($) => $.getStarted)} />
            </ButtonLink>
            <TextButtonAnchor className={styles.explore} href="#training">
              {t(($) => $.explore)}
              <ArrowIcon direction="down" />
            </TextButtonAnchor>
          </div>
          <p className={styles.availability}>{t(($) => $.availability)}</p>
        </div>
        <TrainingBeat />
        <div className={styles.heroVisual}>
          <OverviewConcept />
        </div>
      </section>
      <section id="training" className={styles.trainingSection} aria-labelledby="training-title">
        <div className={styles.trainingLayout}>
          <div className={styles.sectionCopy + ' ' + styles.reveal}>
            <h2 id="training-title">
              {t(($) => $.trainingFirst)}
              <br />
              {t(($) => $.trainingSecond)}
            </h2>
            <p>{t(($) => $.trainingDescription)}</p>
            <p className={styles.planningNote}>{t(($) => $.trainingPlanned)}</p>
          </div>
          <div className={styles.reveal}>
            <TrainingConcept />
          </div>
        </div>
        <ol className={styles.steps}>
          <li className={styles.reveal}>
            <span className={styles.stepNumber} aria-hidden="true">
              01
            </span>
            <h3>{t(($) => $.planTitle)}</h3>
            <p>{t(($) => $.planDescription)}</p>
          </li>
          <li className={styles.reveal}>
            <span className={styles.stepNumber} aria-hidden="true">
              02
            </span>
            <h3>{t(($) => $.logTitle)}</h3>
            <p>{t(($) => $.logDescription)}</p>
          </li>
          <li className={styles.reveal}>
            <span className={styles.stepNumber} aria-hidden="true">
              03
            </span>
            <h3>{t(($) => $.historyTitle)}</h3>
            <p>{t(($) => $.historyDescription)}</p>
          </li>
        </ol>
      </section>
      <section
        id="possibilities"
        className={styles.showcase}
        aria-label={t(($) => $.showcaseLabel)}
      >
        <article className={styles.historyFeature}>
          <div className={styles.reveal}>
            <h2>{t(($) => $.progressTitle)}</h2>
            <p className={styles.featureDescription}>{t(($) => $.progressDescription)}</p>
          </div>
          <div className={styles.reveal}>
            <HistoryConcept />
          </div>
        </article>
        <article className={styles.nutritionFeature}>
          <div className={styles.reveal}>
            <h2>{t(($) => $.nutritionTitle)}</h2>
            <p className={styles.featureDescription}>{t(($) => $.nutritionDescription)}</p>
          </div>
          <div className={styles.reveal}>
            <NutritionConcept />
          </div>
        </article>
      </section>
      <section
        id="account-services"
        className={styles.accountSection}
        aria-labelledby="services-title"
      >
        <div className={styles.sectionCopy + ' ' + styles.reveal}>
          <h2 id="services-title">{t(($) => $.accountTitle)}</h2>
          <p>{t(($) => $.accountDescription)}</p>
          <ul className={styles.serviceList}>
            <li>
              {t(($) => $.profile)}
              <span>{t(($) => $.profileDetail)}</span>
            </li>
            <li>
              {t(($) => $.security)}
              <span>{t(($) => $.securityDetail)}</span>
            </li>
            <li>
              {t(($) => $.membershipInfo)}
              <span>{t(($) => $.membershipDetail)}</span>
            </li>
          </ul>
        </div>
        <div className={styles.accountPanels}>
          <section className={styles.account} aria-labelledby="account-title">
            <div className={styles.panelHeading}>
              <h3 id="account-title">{t(($) => $.yourAccount)}</h3>
              <span className={styles.marker} aria-hidden="true" />
            </div>
            <p className={styles.lead}>{t(($) => $.startAccount)}</p>
            <p className={styles.description}>{t(($) => $.accountIntro)}</p>
            <div className={styles.accountRows}>
              <p>
                <span>{t(($) => $.profile)}</span>
                <span>{t(($) => $.afterSignIn)}</span>
              </p>
              <p>
                <span>{t(($) => $.security)}</span>
                <span>{t(($) => $.passwordManagement)}</span>
              </p>
            </div>
            <ButtonLink to="/home">
              <ArrowButtonContent direction="right" label={t(($) => $.goSignIn)} />
            </ButtonLink>
          </section>
          <section className={styles.membership} aria-labelledby="membership-title">
            <div className={styles.panelHeading}>
              <h3 id="membership-title">{t(($) => $.membership)}</h3>
              <span className="tag">{t(($) => $.accountService)}</span>
            </div>
            <p className={styles.lead}>{t(($) => $.membershipIntro)}</p>
            <p className={styles.description}>{t(($) => $.membershipDescription)}</p>
            <ButtonLink to="/membership">
              <ArrowButtonContent direction="right" label={t(($) => $.signInMembership)} />
            </ButtonLink>
            <p className={styles.note}>{t(($) => $.benefitsNote)}</p>
          </section>
        </div>
      </section>
      <section id="faq" className={styles.faq} aria-labelledby="faq-title">
        <div className={styles.reveal}>
          <h2 id="faq-title">{t(($) => $.faqTitle)}</h2>
        </div>
        <div className={styles.questions}>
          <details open>
            <summary>
              {t(($) => $.faqAvailable)}
              <FaqToggle />
            </summary>
            <p>{t(($) => $.faqAvailableAnswer)}</p>
          </details>
          <details>
            <summary>
              {t(($) => $.faqPlanned)}
              <FaqToggle />
            </summary>
            <p>{t(($) => $.faqPlannedAnswer)}</p>
          </details>
          <details>
            <summary>
              {t(($) => $.faqPaid)}
              <FaqToggle />
            </summary>
            <p>{t(($) => $.faqPaidAnswer)}</p>
          </details>
        </div>
      </section>
      <section className={styles.cta} aria-labelledby="cta-title">
        <div className={styles.reveal}>
          <h2 id="cta-title">
            {t(($) => $.ctaFirst)}
            <br />
            {t(($) => $.ctaSecond)}
          </h2>
          <p>{t(($) => $.ctaDescription)}</p>
          <ButtonLink to="/register">
            <ArrowButtonContent direction="right" label={t(($) => $.createAccount)} />
          </ButtonLink>
          <p className={styles.ctaNote}>{t(($) => $.ctaNote)}</p>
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

// Decorative session bars: a rising volume trend with deterministic swings, quantized to ten height levels.
const beatLevels = Array.from({ length: 64 }, (_, index) =>
  Math.min(
    10,
    Math.max(
      1,
      Math.round(2 + (index / 63) * 6 + 1.6 * Math.sin(index * 1.7) + Math.sin(index * 0.45)),
    ),
  ),
)

function TrainingBeat() {
  return (
    <div className={styles.beat} aria-hidden="true">
      {beatLevels.map((level, index) => (
        <span
          key={index}
          className={`${styles['level' + level]}${level >= 8 ? ' ' + styles.peak : ''}`}
        />
      ))}
    </div>
  )
}
