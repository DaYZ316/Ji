import { getLocale } from '@/shared/i18n/i18n'
import { FloatingField } from '@/shared/ui/FloatingField'
import { transitionNavigation } from '@/shared/ui/startup/transitionNavigation'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useAuth } from '@/shared/auth/useAuth'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { Brand } from '@/shared/ui/Brand'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import {
  bindOAuth,
  cancelOAuth,
  getOAuthPending,
  type OAuthPending,
  type OAuthReplacement,
  registerOAuth,
  setupOAuthPassword,
} from './oauthApi'
import { WelcomeJourney } from './WelcomeJourney'
import { useWelcomeStepMotion } from './useWelcomeStepMotion'
import accountStyles from './Account.module.css'
import styles from './OAuth.module.css'

function BackContent({
  label,
  direction = 'left',
}: {
  label: string
  direction?: 'left' | 'right'
}) {
  const arrowPath =
    direction === 'right'
      ? 'm8 3.757 4.243 4.243L8 12.243M3.757 8h8.486'
      : 'M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486'
  return (
    <>
      <svg
        className={accountStyles.backArrow}
        viewBox="0 0 16 16"
        preserveAspectRatio={direction === 'right' ? 'xMinYMid meet' : undefined}
        fill="none"
        aria-hidden="true"
      >
        <path d={arrowPath} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className={accountStyles.backText}>{label}</span>
      <svg
        className={accountStyles.backArrowNext}
        viewBox="0 0 16 16"
        preserveAspectRatio={direction === 'right' ? 'xMaxYMid meet' : undefined}
        fill="none"
        aria-hidden="true"
      >
        <path d={arrowPath} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </>
  )
}

export function OAuthCompletePage() {
  const { t } = useTranslation('welcome')
  const { t: authText } = useTranslation('auth')
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState<OAuthPending>()
  const [mode, setMode] = useState<'bind' | 'register'>('bind')
  const [step, setStep] = useState<'choose' | 'account'>('choose')
  const [replacement, setReplacement] = useState<OAuthReplacement>()
  const { panel, move } = useWelcomeStepMotion(`${step}-${replacement ? 'confirm' : 'normal'}`)
  const topbarReveal = useReveal<HTMLElement>()
  const introReveal = useReveal<HTMLDivElement>()
  const desktopJourneyReveal = useReveal<HTMLElement>()
  const mobileJourneyReveal = useReveal<HTMLDetailsElement>()
  const [error, setError] = useState<ErrorDescription>()
  const [terminal, setTerminal] = useState(false)
  const [busy, setBusy] = useState<'save' | 'cancel'>()
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const usernameInput = useRef<HTMLInputElement>(null)
  const loaded = useRef(false)
  const result = new URLSearchParams(location.search).get('result')
  const handledResult = useRef<string | null>(null)
  const fieldErrors = useFieldErrors(
    mode === 'register' || pending?.purpose === 'PASSWORD_SETUP'
      ? ['username', 'password', 'confirmPassword']
      : ['username', 'password'],
  )
  useErrorNotification('oauth-completion', error)
  useEffect(() => {
    if (!result || handledResult.current === result) return
    handledResult.current = result
    const reason =
      result === 'cancelled' ||
      result === 'expired' ||
      result === 'context_changed' ||
      result === 'in_use'
        ? result
        : 'failed'
    toast.show({
      id: 'oauth-callback',
      title: (
        <LocalizedText ns="accountFeedback">
          {(text) =>
            reason === 'cancelled'
              ? text(($) => $.cancelled)
              : reason === 'expired'
                ? text(($) => $.expired)
                : reason === 'context_changed'
                  ? text(($) => $.contextChanged)
                  : reason === 'in_use'
                    ? text(($) => $.identityInUse)
                    : text(($) => $.authorizationFailed)
          }
        </LocalizedText>
      ),
      tone:
        reason === 'cancelled'
          ? 'info'
          : reason === 'expired' || reason === 'context_changed'
            ? 'warning'
            : 'error',
    })
  }, [result, toast])
  useEffect(() => {
    if (auth.status === 'loading' || result || loaded.current) return
    const controller = new AbortController()
    getOAuthPending(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        loaded.current = true
        setPending(value)
        if (value.purpose === 'BIND') setMode('bind')
        if (value.purpose !== 'LOGIN' || value.username !== null) setStep('account')
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(describeError(failure))
          setTerminal(true)
        }
      })
    return () => controller.abort()
  }, [auth.status, result])
  useEffect(() => {
    if (terminal || result) {
      heading.current?.focus()
      return
    }
    if (!pending) return
    if (step === 'choose') heading.current?.focus()
    else if (pending.purpose !== 'PASSWORD_SETUP') usernameInput.current?.focus()
  }, [step, pending, terminal, result])

  function fail(failure: unknown) {
    setError(fieldErrors.accept(failure))
    if (
      failure instanceof ApiError &&
      [
        'OAUTH_FLOW_EXPIRED',
        'OAUTH_CONTEXT_CHANGED',
        'OAUTH_BINDING_CHANGED',
        'OAUTH_IDENTITY_IN_USE',
        'SESSION_CHANGED',
        'UNAUTHENTICATED',
      ].includes(failure.code || '')
    ) {
      form.current?.reset()
      setReplacement(undefined)
      setTerminal(true)
    }
  }

  async function cancel() {
    if (busy) return
    setBusy('cancel')
    setError(undefined)
    form.current?.reset()
    try {
      await cancelOAuth()
      toast.show({
        id: 'oauth-cancelled',
        tone: 'info',
        title: (
          <LocalizedText ns="accountFeedback">{(text) => text(($) => $.cancelled)}</LocalizedText>
        ),
      })
      await navigate(auth.status === 'ready' ? '/account#connections' : '/login', { replace: true })
    } catch (failure) {
      fail(failure)
    } finally {
      setBusy(undefined)
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending || busy || terminal || result || step !== 'account') return
    const values = new FormData(event.currentTarget)
    const username = values.get('username') as string
    const password = values.get('password') as string
    const setup = pending.purpose === 'PASSWORD_SETUP'
    fieldErrors.clear()
    setError(undefined)
    if ((mode === 'register' || setup) && password !== values.get('confirmPassword')) {
      fieldErrors.set('confirmPassword', { kind: 'local', key: 'passwordMismatch' })
      return
    }
    setBusy('save')
    try {
      if (setup) {
        await setupOAuthPassword(password)
        form.current?.reset()
        toast.show({
          id: 'oauth-saved',
          title: (
            <LocalizedText ns="accountFeedback">
              {(text) => text(($) => $.passwordSet)}
            </LocalizedText>
          ),
          tone: 'success',
        })
        await move(1, () => navigate('/account#connections', { replace: true }))
      } else {
        const outcome =
          mode === 'register'
            ? await registerOAuth(username, password)
            : await bindOAuth(username, password, replacement?.existing.id)
        const nextReplacement = outcome.replacement
        if (nextReplacement) {
          await move(1, () => setReplacement(nextReplacement))
          return
        }
        await transitionNavigation(() => {
          form.current?.reset()
          if (mode !== 'register')
            toast.show({
              id: 'oauth-saved',
              title: (
                <LocalizedText ns="accountFeedback">
                  {(text) => text(($) => $.connected, { provider: pending.providerName })}
                </LocalizedText>
              ),
              tone: 'success',
            })
          return navigate(
            registering
              ? '/welcome?step=identity&returnTo=' +
                  encodeURIComponent(outcome.returnTo || '/home') +
                  '&name=' +
                  encodeURIComponent(pending.profileName || pending.displayName)
              : pending.purpose === 'BIND'
                ? '/account#connections'
                : outcome.returnTo || '/home',
            { replace: true },
          )
        })
      }
    } catch (failure) {
      fail(failure)
    } finally {
      setBusy(undefined)
    }
  }

  const setup = pending?.purpose === 'PASSWORD_SETUP'
  const registering = mode === 'register'
  const canChoose = pending?.purpose === 'LOGIN' && pending.username === null
  const choosing = canChoose && step === 'choose'

  function chooseMode(choice: 'bind' | 'register') {
    form.current?.reset()
    setReplacement(undefined)

    fieldErrors.clear()
    setError(undefined)
    setMode(choice)
  }

  function backToChoices() {
    void move(-1, () => {
      form.current?.reset()
      setReplacement(undefined)
      fieldErrors.clear()
      setError(undefined)
      setStep('choose')
    })
  }

  if (result || terminal) {
    return (
      <Shell fullWidth footer={false} hideHeader contentLang={getLocale()}>
        <section className={styles.complete + ' ' + styles.recovery} aria-labelledby="oauth-title">
          <div className={styles.recoveryContent}>
            <img
              className={styles.recoveryLogo}
              src="/brand/ji-logo-dark.svg?v=6"
              width="52"
              height="58"
              alt=""
              aria-hidden="true"
              draggable={false}
            />
            <div className={styles.recoveryHeading}>
              <h1 ref={heading} id="oauth-title" tabIndex={-1}>
                {t(($) => $.oauth.recoveryTitle)}
              </h1>
              <p>
                {auth.status === 'ready'
                  ? t(($) => $.oauth.recoveryAccountNote)
                  : t(($) => $.oauth.recoveryLoginNote)}
              </p>
            </div>
            <div className={styles.recoveryActions}>
              <Link
                className={accountStyles.back + ' ' + styles.recoveryReturn}
                to={auth.status === 'ready' ? '/account#connections' : '/login'}
                replace
              >
                <span className={styles.recoveryReturnBody}>
                  <BackContent
                    direction="right"
                    label={
                      auth.status === 'ready'
                        ? t(($) => $.oauth.backAccount)
                        : t(($) => $.oauth.backLogin)
                    }
                  />
                </span>
              </Link>
              <Link className={styles.recoveryHome} to="/" replace>
                {authText(($) => $.backHome)}
              </Link>
            </div>
          </div>
        </section>
      </Shell>
    )
  }
  return (
    <Shell fullWidth footer={false} hideHeader contentLang={getLocale()}>
      <section className={styles.complete} aria-labelledby="oauth-title">
        <header ref={topbarReveal} className={styles.topbar}>
          <button
            type="button"
            className={accountStyles.back + ' ' + styles.back}
            onClick={() => void cancel()}
            disabled={!!busy}
          >
            <BackContent label={t(($) => $.welcome.cancel)} />
          </button>
          {pending?.provider === 'google' && (
            <div className={styles.githubIdentity + ' ' + styles.githubAccount}>
              <h2 className={styles.githubProvider}>
                <Trans
                  ns="welcome"
                  i18nKey={($) => $.welcome.googleIdentity}
                  components={{ provider: <span className={styles.githubProviderName} /> }}
                />
              </h2>
              <div className={styles.githubAvatar}>
                <Avatar
                  seed={`${pending.provider}:${pending.displayName}`}
                  url={pending.avatarUrl}
                />
              </div>
              <div className={styles.githubDetails}>
                <dl className={styles.githubFacts}>
                  <dt>{t(($) => $.welcome.providerNickname)}</dt>
                  <dd>
                    <strong>{pending.profileName || pending.displayName}</strong>
                  </dd>
                  {pending.email?.trim() && (
                    <>
                      <dt>{t(($) => $.welcome.profileEmail)}</dt>
                      <dd>{pending.email.trim()}</dd>
                    </>
                  )}
                </dl>
              </div>
            </div>
          )}
          {pending?.provider === 'github' && (
            <div className={styles.githubIdentity + ' ' + styles.githubAccount}>
              <h2 className={styles.githubProvider}>
                <Trans
                  ns="welcome"
                  i18nKey={($) => $.welcome.githubIdentity}
                  components={{ provider: <span className={styles.githubProviderName} /> }}
                />
              </h2>
              <div className={styles.githubAvatar}>
                <Avatar
                  seed={`${pending.provider}:${pending.displayName}`}
                  url={pending.avatarUrl}
                />
              </div>
              <div className={styles.githubDetails}>
                <dl className={styles.githubFacts}>
                  {pending.profileName?.trim() && (
                    <>
                      <dt>{t(($) => $.welcome.providerNickname)}</dt>
                      <dd>
                        <strong>{pending.profileName.trim()}</strong>
                      </dd>
                    </>
                  )}
                  <dt>{t(($) => $.welcome.providerUsername)}</dt>
                  <dd>
                    {pending.profileUrl ? (
                      <a
                        className={styles.githubLink}
                        href={pending.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span className={styles.githubLinkLabel}>@{pending.displayName}</span>
                        <span className={styles.githubLinkArrow} aria-hidden="true">
                          {[0, 1].map((index) => (
                            <svg
                              key={index}
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M7 17 17 7M7 7h10v10" />
                            </svg>
                          ))}
                        </span>
                      </a>
                    ) : (
                      <span>@{pending.displayName}</span>
                    )}
                  </dd>
                  {pending.email?.trim() && (
                    <>
                      <dt>{t(($) => $.welcome.profileEmail)}</dt>
                      <dd>{pending.email.trim()}</dd>
                    </>
                  )}
                </dl>
              </div>
            </div>
          )}
        </header>
        <div ref={introReveal} className={styles.intro}>
          <div className={styles.welcomeLogo}>
            <Brand showName={false} />
          </div>
          <h1>
            <Trans
              ns="welcome"
              i18nKey={($) => $.welcome.title}
              components={{ brand: <span className={styles.welcomeBrand} /> }}
            />
          </h1>
          <p>{t(($) => $.welcome.intro)}</p>
        </div>
        <aside ref={desktopJourneyReveal} className={styles.desktopJourney}>
          {pending && (
            <WelcomeJourney
              stage={setup ? 'password' : replacement ? 'confirm' : step}
              mode={mode}
            />
          )}
        </aside>
        <div className={styles.panel} ref={panel}>
          <div className={styles.heading}>
            <div className={styles.headingRow}>
              {canChoose && !choosing && (
                <button
                  type="button"
                  className={accountStyles.back + ' ' + styles.back}
                  aria-label={t(($) => $.oauth.back)}
                  disabled={!!busy}
                  onClick={backToChoices}
                >
                  <BackContent label={t(($) => $.oauth.back)} />
                </button>
              )}
              <h2 ref={heading} id="oauth-title" tabIndex={-1}>
                {setup
                  ? t(($) => $.oauth.newPassword)
                  : choosing
                    ? t(($) => $.welcome.chooseTitle)
                    : registering
                      ? t(($) => $.welcome.registerTitle)
                      : t(($) => $.welcome.bindTitle)}
              </h2>
            </div>
            {pending && !setup && !choosing && (
              <p>{registering ? t(($) => $.welcome.registerNote) : t(($) => $.welcome.bindNote)}</p>
            )}
          </div>
          {!pending ? (
            <LoadingState label={t(($) => $.oauth.verifying)} />
          ) : (
            <>
              {choosing ? (
                <div className={styles.choiceStep}>
                  <div
                    className={styles.choices}
                    role="group"
                    aria-label={t(($) => $.welcome.choices)}
                  >
                    {(['bind', 'register'] as const).map((choice) => (
                      <div key={choice} className={styles.choiceRow}>
                        <div className={styles.choice} data-selected={choice === mode}>
                          <button
                            type="button"
                            disabled={!!busy}
                            className={styles.choiceButton}
                            aria-pressed={choice === mode}
                            aria-describedby={'welcome-choice-' + choice}
                            onClick={() => chooseMode(choice)}
                          >
                            {choice === 'bind'
                              ? t(($) => $.oauth.bindExisting)
                              : t(($) => $.oauth.registerAndBind)}
                          </button>
                          <p id={'welcome-choice-' + choice}>
                            {choice === 'bind'
                              ? t(($) => $.welcome.bindChoiceNote)
                              : t(($) => $.welcome.registerChoiceNote)}
                          </p>
                        </div>
                        {choice === mode && (
                          <button
                            type="button"
                            className={styles.choiceContinue}
                            aria-label={t(($) => $.welcome.continue)}
                            disabled={!!busy}
                            onPointerEnter={(event) => {
                              const rect = event.currentTarget.getBoundingClientRect()
                              event.currentTarget.style.setProperty(
                                '--choice-hover-x',
                                `${event.clientX - rect.left}px`,
                              )
                              event.currentTarget.style.setProperty(
                                '--choice-hover-y',
                                `${event.clientY - rect.top}px`,
                              )
                            }}
                            onFocus={(event) => {
                              if (!event.currentTarget.matches(':focus-visible')) return
                              event.currentTarget.style.setProperty('--choice-hover-x', '50%')
                              event.currentTarget.style.setProperty('--choice-hover-y', '50%')
                            }}
                            onClick={() => void move(1, () => setStep('account'))}
                          >
                            <span className={styles.choiceContinueArrow} aria-hidden="true">
                              {[0, 1].map((index) => (
                                <svg key={index} viewBox="0 0 24 24" fill="none">
                                  <path
                                    d="M5 12h14m-6-6 6 6-6 6"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              ))}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className={styles.note}>{t(($) => $.welcome.choiceHint)}</p>
                </div>
              ) : (
                <form
                  ref={form}
                  className={accountStyles.form}
                  onSubmit={(event) => void save(event)}
                  onInputCapture={fieldErrors.onInput}
                  onInvalidCapture={fieldErrors.onInvalid}
                >
                  {setup && <p>{t(($) => $.oauth.passwordSetupNote)}</p>}
                  {replacement && (
                    <div
                      className={styles.confirmation}
                      role="group"
                      aria-labelledby="oauth-replacement-title"
                    >
                      <h2 id="oauth-replacement-title">{t(($) => $.oauth.replacementTitle)}</h2>
                      <p>
                        {t(($) => $.oauth.replacementAccount, { username: replacement.username })}
                      </p>
                      <p>
                        {t(($) => $.oauth.replacementOld, {
                          provider: pending.providerName,
                          name: replacement.existing.displayName,
                        })}
                      </p>
                      <p>
                        {t(($) => $.oauth.replacementNew, {
                          provider: pending.providerName,
                          name: replacement.incomingDisplayName,
                        })}
                      </p>
                      <p>{t(($) => $.oauth.replacementNote)}</p>
                    </div>
                  )}
                  <div className={accountStyles.field}>
                    <FloatingField label={t(($) => $.oauth.username)}>
                      <input
                        ref={usernameInput}
                        id="oauth-username"
                        {...fieldErrors.props('username')}
                        autoComplete="username"
                        required
                        pattern={registering ? '[A-Za-z0-9_]{6,32}' : '[A-Za-z0-9_]{3,32}'}
                        maxLength={32}
                        defaultValue={
                          pending.username ||
                          (registering &&
                          pending.provider === 'github' &&
                          /^[A-Za-z0-9_]{6,32}$/.test(pending.displayName)
                            ? pending.displayName
                            : '')
                        }
                        readOnly={setup || pending.username !== null || !!replacement}
                        disabled={!!busy}
                      />
                    </FloatingField>
                    <FieldFeedback name="username" error={fieldErrors.fields.username} />
                  </div>
                  <div className={accountStyles.field}>
                    <FloatingField
                      label={setup ? t(($) => $.oauth.newPassword) : t(($) => $.oauth.password)}
                    >
                      <input
                        id="oauth-password"
                        {...fieldErrors.props('password')}
                        type="password"
                        autoComplete={registering || setup ? 'new-password' : 'current-password'}
                        placeholder={
                          registering || setup
                            ? authText(($) => $.validation.registerPasswordFormat)
                            : undefined
                        }
                        required
                        minLength={registering || setup ? 8 : 1}
                        maxLength={registering || setup ? 64 : 128}
                        readOnly={!!replacement}
                        aria-describedby={
                          fieldErrors.fields.password
                            ? 'field-error-password'
                            : registering || setup
                              ? 'oauth-password-rule'
                              : undefined
                        }
                        disabled={!!busy}
                      />
                    </FloatingField>
                    <FieldFeedback name="password" error={fieldErrors.fields.password} />
                    {(registering || setup) && (
                      <small id="oauth-password-rule" hidden>
                        <LocalizedText ns="auth">
                          {(text) => text(($) => $.validation.registerPasswordFormat)}
                        </LocalizedText>
                      </small>
                    )}
                  </div>
                  {(registering || setup) && (
                    <div className={accountStyles.field}>
                      <FloatingField label={t(($) => $.oauth.confirmPassword)}>
                        <input
                          id="oauth-confirm"
                          {...fieldErrors.props('confirmPassword')}
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={8}
                          maxLength={64}
                          disabled={!!busy}
                        />
                      </FloatingField>
                      <FieldFeedback
                        name="confirmPassword"
                        error={fieldErrors.fields.confirmPassword}
                      />
                    </div>
                  )}

                  <LoadingButton
                    type="submit"
                    className={styles.submitButton}
                    busy={busy === 'save'}
                    disabled={!!busy}
                    busyLabel={t(($) => $.oauth.verifying)}
                    onPointerEnter={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect()
                      event.currentTarget.style.setProperty(
                        '--submit-hover-x',
                        `${event.clientX - rect.left}px`,
                      )
                      event.currentTarget.style.setProperty(
                        '--submit-hover-y',
                        `${event.clientY - rect.top}px`,
                      )
                    }}
                    onFocus={(event) => {
                      if (!event.currentTarget.matches(':focus-visible')) return
                      event.currentTarget.style.setProperty('--submit-hover-x', '50%')
                      event.currentTarget.style.setProperty('--submit-hover-y', '50%')
                    }}
                  >
                    <span className={styles.submitContent}>
                      <span className={styles.submitText}>
                        {replacement
                          ? t(($) => $.oauth.confirmReplacement)
                          : setup
                            ? t(($) => $.oauth.setupPassword)
                            : registering
                              ? t(($) => $.oauth.submitRegistration)
                              : t(($) => $.oauth.bind)}
                      </span>
                      {[0, 1].map((index) => (
                        <svg
                          key={index}
                          className={index === 0 ? styles.submitArrow : styles.submitArrowIncoming}
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M5 12h14m-6-6 6 6-6 6"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ))}
                    </span>
                  </LoadingButton>
                  {replacement && (
                    <button
                      type="button"
                      className="secondary"
                      disabled={!!busy}
                      onClick={() => {
                        void move(-1, () => {
                          form.current?.reset()
                          setReplacement(undefined)
                        })
                      }}
                    >
                      {t(($) => $.oauth.keepExisting)}
                    </button>
                  )}
                </form>
              )}
            </>
          )}
        </div>
        {pending && (
          <details ref={mobileJourneyReveal} className={styles.mobileJourney}>
            <summary>{t(($) => $.welcome.viewJourney)}</summary>
            <WelcomeJourney
              stage={setup ? 'password' : replacement ? 'confirm' : step}
              mode={mode}
            />
          </details>
        )}
      </section>
    </Shell>
  )
}
