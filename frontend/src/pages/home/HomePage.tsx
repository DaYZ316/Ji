import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { Link } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Shell } from '@/shared/layout/Shell'
import { useEffect, useState } from 'react'
import { ApiError, describeError, restoreSession } from '@/shared/api/client'
import { getHealth } from '@/shared/api/health'
import { serviceWakeEnabled, ServiceUnavailableError } from '@/shared/api/serviceWake'
import { useServiceConnection } from '@/shared/api/useServiceConnection'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'
import { getMembership, type Membership } from '@/shared/api/account'
import { Brand } from '@/shared/ui/Brand'
import { OverviewConcept, TrainingConcept, HistoryConcept, NutritionConcept } from './HomeConcepts'
import styles from './HomePage.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'

type ConnectionState =
  { kind: 'loading' } | { kind: 'ready' } | { kind: 'unavailable'; error: ErrorDescription }

const unavailableError: ErrorDescription = { kind: 'local', key: 'unavailable' }

export function HomePage() {
  const auth = useAuth()
  const service = useServiceConnection()
  const sessionLoading = useSessionLoading()
  const { t: common } = useTranslation('common')
  const { t } = useTranslation('home')
  const { user, error: userError, retry: retryUser } = useCurrentUser()
  const [connection, setConnection] = useState<ConnectionState>({ kind: 'loading' })
  const [request, setRequest] = useState(0)
  const [membership, setMembership] = useState<{
    auth: typeof auth
    data?: Membership
    error?: ErrorDescription
  }>()
  const [membershipAttempt, setMembershipAttempt] = useState(0)

  useEffect(() => {
    if (auth.status !== 'ready') return
    const controller = new AbortController()
    getMembership(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setMembership({ auth, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setMembership({ auth, error: describeError(error) })
      })
    return () => controller.abort()
  }, [auth, membershipAttempt])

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
            (error instanceof ApiError && error.status === 503) ||
            error instanceof ServiceUnavailableError
              ? { kind: 'local', key: 'unavailable' }
              : describeError(error),
        })
      })
    return () => controller.abort()
  }, [request])

  const connectionKind =
    serviceWakeEnabled && service.status !== 'idle'
      ? service.status === 'connecting'
        ? 'loading'
        : service.status === 'error'
          ? 'unavailable'
          : 'ready'
      : connection.kind
  const loading = connectionKind === 'loading'
  const connectionError: ErrorDescription | undefined = serviceWakeEnabled
    ? unavailableError
    : connection.kind === 'unavailable'
      ? connection.error
      : undefined
  const connectingLabel = serviceWakeEnabled
    ? service.slow
      ? common(($) => $.connection.firstConnection)
      : common(($) => $.connection.connecting)
    : common(($) => $.connection.checking)
  const status =
    connectionKind === 'ready'
      ? common(($) => $.connection.ready)
      : loading
        ? common(($) => $.connection.loading)
        : common(($) => $.connection.error)
  const currentMembership = membership?.auth === auth ? membership : undefined
  const membershipData = currentMembership?.data
  useErrorNotification('home-membership', currentMembership?.error, 'membership')
  useErrorNotification(
    'connection',
    connectionKind === 'unavailable' && (auth.status === 'ready' || auth.status === 'anonymous')
      ? connectionError
      : undefined,
    'connection',
  )
  function refresh() {
    setConnection({ kind: 'loading' })
    setRequest((value) => value + 1)
  }

  const accountPath = auth.status === 'ready' ? '/account' : '/login?returnTo=%2Faccount'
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
          <Link to={accountPath}>
            {auth.status === 'ready' ? t(($) => $.accountCenter) : t(($) => $.signIn)}
          </Link>
          {auth.status === 'anonymous' && <Link to="/register">{t(($) => $.createAccount)}</Link>}
          <Link to={auth.status === 'ready' ? '/membership' : '/login?returnTo=%2Fmembership'}>
            {t(($) => $.membership)}
          </Link>
        </nav>
      </div>
      <div className={styles.footerBottom}>
        <p>
          © {new Date().getFullYear()} <span lang="zh-CN">迹 Ji</span>
        </p>
        <a href="/fonts/licenses.html">{t(($) => $.licenses)}</a>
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
            {connectionKind === 'unavailable' && (
              <ErrorNotice id="connection" error={connectionError} title="connection" />
            )}
          </div>
          <LoadingButton
            type="button"
            className="secondary"
            busy={loading}
            busyLabel={connectingLabel}
            onClick={refresh}
          >
            {common(($) => $.connection.retry)}
          </LoadingButton>
        </section>
      </div>
    </div>
  )
  return (
    <Shell contentLang={getLocale()} fullWidth footer={footer} sessionLoadingInContent>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heading}>
          <h1 id="home-title">
            {t(($) => $.heroFirst)}
            <br />
            {t(($) => $.heroSecond)}
          </h1>
          <p className={styles.heroDescription}>{t(($) => $.heroDescription)}</p>
          <div className={styles.heroActions}>
            <Link className="button" to={accountPath}>
              {auth.status === 'ready' ? t(($) => $.enterAccount) : t(($) => $.getStarted)}
              <Arrow />
            </Link>
            <a className={styles.textLink} href="#training">
              {t(($) => $.explore)}
              <span aria-hidden="true">↓</span>
            </a>
          </div>
          <p className={styles.availability}>{t(($) => $.availability)}</p>
        </div>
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
            <h3>{t(($) => $.planTitle)}</h3>
            <p>{t(($) => $.planDescription)}</p>
          </li>
          <li className={styles.reveal}>
            <h3>{t(($) => $.logTitle)}</h3>
            <p>{t(($) => $.logDescription)}</p>
          </li>
          <li className={styles.reveal}>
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
            {auth.status === 'ready' ? (
              user ? (
                <>
                  <p className={styles.username}>{user.username}</p>
                  <p>
                    <span className="tag">
                      {user.role === 'ADMIN' ? t(($) => $.admin) : t(($) => $.user)}
                    </span>
                  </p>
                  <p className={styles.description}>{t(($) => $.manageAccount)}</p>
                  <Link className={styles.textLink} to="/account">
                    {t(($) => $.viewProfile)}
                    <Arrow />
                  </Link>
                </>
              ) : userError ? (
                <div className={styles.loadState}>
                  <ErrorNotice id="current-user" error={userError} title="account" />
                  <button className="secondary" onClick={retryUser}>
                    {t(($) => $.retry)}
                  </button>
                </div>
              ) : (
                <LoadingState label={common(($) => $.loading.account)} />
              )
            ) : auth.status === 'anonymous' ? (
              <>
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
                <Link className={styles.textLink} to="/login">
                  {t(($) => $.goSignIn)}
                  <Arrow />
                </Link>
              </>
            ) : (
              <div className={styles.loadState}>
                {auth.status === 'error' ? (
                  <ErrorNotice id="session" error={auth.error} title="session" />
                ) : (
                  <LoadingState label={sessionLoading.label} />
                )}
                {auth.status === 'error' && (
                  <button className="secondary" onClick={() => void restoreSession()}>
                    {t(($) => $.retrySession)}
                  </button>
                )}
              </div>
            )}
          </section>
          <section className={styles.membership} aria-labelledby="membership-title">
            <div className={styles.panelHeading}>
              <h3 id="membership-title">{t(($) => $.membership)}</h3>
              <span className="tag">{t(($) => $.accountService)}</span>
            </div>
            {auth.status === 'ready' ? (
              membershipData ? (
                <>
                  <p className={styles.lead}>{t(($) => $.tiers[membershipData.tier])}</p>
                  <p className={styles.description}>
                    {t(($) => $.statuses[membershipData.status])}
                  </p>
                  <Link className="button secondary" to="/membership">
                    {t(($) => $.viewMembership)}
                  </Link>
                </>
              ) : currentMembership?.error ? (
                <div className={styles.loadState}>
                  <ErrorNotice
                    id="home-membership"
                    error={currentMembership.error}
                    title="membership"
                  />
                  <button
                    className="secondary"
                    onClick={() => {
                      setMembership(undefined)
                      setMembershipAttempt((value) => value + 1)
                    }}
                  >
                    {t(($) => $.retry)}
                  </button>
                </div>
              ) : (
                <LoadingState label={common(($) => $.loading.membership)} />
              )
            ) : (
              <>
                <p className={styles.lead}>{t(($) => $.membershipIntro)}</p>
                <p className={styles.description}>{t(($) => $.membershipDescription)}</p>
                {auth.status === 'anonymous' && (
                  <Link className="button secondary" to="/login?returnTo=%2Fmembership">
                    {t(($) => $.signInMembership)}
                  </Link>
                )}
              </>
            )}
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
              <span aria-hidden="true">+</span>
            </summary>
            <p>{t(($) => $.faqAvailableAnswer)}</p>
          </details>
          <details>
            <summary>
              {t(($) => $.faqPlanned)}
              <span aria-hidden="true">+</span>
            </summary>
            <p>{t(($) => $.faqPlannedAnswer)}</p>
          </details>
          <details>
            <summary>
              {t(($) => $.faqPaid)}
              <span aria-hidden="true">+</span>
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
          <Link className="button" to={auth.status === 'ready' ? '/account' : '/register'}>
            {auth.status === 'ready' ? t(($) => $.enterAccount) : t(($) => $.createAccount)}
            <Arrow />
          </Link>
          <p className={styles.ctaNote}>{t(($) => $.ctaNote)}</p>
        </div>
      </section>
    </Shell>
  )
}
function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  )
}
