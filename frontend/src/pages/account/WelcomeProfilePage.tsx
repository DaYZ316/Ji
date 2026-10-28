import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { Brand } from '@/shared/ui/Brand'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import {
  getProfile,
  saveOnboardingBody,
  saveOnboardingIdentity,
  skipOnboarding,
  type Profile,
} from './api'
import { WelcomeJourney } from './WelcomeJourney'
import { useWelcomeStepMotion } from './useWelcomeStepMotion'
import styles from './OAuth.module.css'
import accountStyles from './Account.module.css'

function safeTarget(value: string | null) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\r\n]/.test(value) ||
    /^\/(login|register|oauth|welcome|api)([/?#]|$)/i.test(value)
  )
    return '/home'
  try {
    const parsed = new URL(value, 'https://ji.invalid')
    const path = decodeURIComponent(parsed.pathname)
    if (
      parsed.origin !== 'https://ji.invalid' ||
      path.startsWith('//') ||
      path.includes('\\') ||
      /[\r\n]/.test(path) ||
      /^\/(login|register|oauth|welcome|api)([/?#]|$)/i.test(path)
    )
      return '/home'
    return parsed.pathname + parsed.search + parsed.hash
  } catch {
    return '/home'
  }
}

export function WelcomeProfilePage() {
  const { t } = useTranslation('account')
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const step = params.get('step') === 'body' ? 'body' : 'identity'
  const { panel, move } = useWelcomeStepMotion(
    step,
    (location.state as { welcomeSlide?: boolean } | null)?.welcomeSlide === true,
  )
  const target = safeTarget(params.get('returnTo'))
  const [initialName] = useState(() => params.get('name'))
  const { user, updateNickname, updateAvatar, updateOnboardingStep } = useCurrentUser()
  const [profile, setProfile] = useState<Profile>()
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [gender, setGender] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  const displayName = (profile ? nickname.trim() : user?.nickname) || user?.username || ''
  const accountFacts = [
    {
      label: t(($) => $.welcome.providerNickname),
      value: (profile ? nickname : user?.nickname || '').trim(),
    },
    {
      label: t(($) => $.welcome.providerUsername),
      value: user?.username ? '@' + user.username : '',
    },
    { label: t(($) => $.welcome.profileEmail), value: email.trim() },
    {
      label: t(($) => $.welcome.profileGender),
      value:
        gender === 'MALE'
          ? t(($) => $.welcome.male)
          : gender === 'FEMALE'
            ? t(($) => $.welcome.female)
            : gender === 'OTHER'
              ? t(($) => $.welcome.other)
              : '',
    },
    { label: t(($) => $.welcome.profileBirth), value: birthDate },
    { label: t(($) => $.welcome.profileHeight), value: height.trim() },
    { label: t(($) => $.welcome.profileWeight), value: weight.trim() },
  ]
  const fieldErrors = useFieldErrors(
    step === 'identity' ? ['nickname', 'email'] : ['gender', 'birthDate', 'heightCm', 'weightKg'],
  )
  useErrorNotification('welcome-profile', error, 'save')
  useEffect(() => {
    const controller = new AbortController()
    getProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setProfile(value)
        updateOnboardingStep(value.onboardingStep)
        setNickname((value.nickname || initialName || '').slice(0, 32))
        setEmail(value.email || '')
        setGender(value.gender || '')
        setBirthDate(value.birthDate || '')
        setHeight(value.heightCm?.toString() || '')
        setWeight(value.weightKg?.toString() || '')
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(describeError(failure))
      })
    return () => controller.abort()
  }, [initialName, updateOnboardingStep])
  function next(nextStep: 'identity' | 'body') {
    setError(undefined)
    fieldErrors.clear()
    const query = new URLSearchParams(location.search)
    query.set('step', nextStep)
    query.delete('name')
    void move(nextStep === 'body' ? 1 : -1, () => navigate('/welcome?' + query.toString()))
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !profile) return
    if (step === 'identity' && !nickname.trim()) {
      fieldErrors.set('nickname', { kind: 'local', key: 'required' })
      event.currentTarget.querySelector<HTMLInputElement>('[name="nickname"]')?.focus()
      return
    }
    setBusy(true)
    fieldErrors.clear()
    setError(undefined)
    try {
      const saved =
        step === 'identity'
          ? await saveOnboardingIdentity({ nickname: nickname.trim(), email: email.trim() || null })
          : await saveOnboardingBody({
              gender: gender ? (gender as 'MALE' | 'FEMALE' | 'OTHER') : null,
              birthDate: birthDate || null,
              heightCm: height ? Number(height) : null,
              weightKg: weight ? Number(weight) : null,
            })
      setProfile(saved)
      setNickname(saved.nickname || '')
      setEmail(saved.email || '')
      updateNickname(saved.nickname)
      updateAvatar(saved.avatarUrl)
      updateOnboardingStep(saved.onboardingStep)
      if (saved.onboardingStep === 'COMPLETED')
        await move(1, () => navigate(target, { replace: true }))
      else if (step === 'identity') next('body')
      else await move(1, () => navigate(target, { replace: true }))
    } catch (failure) {
      setError(fieldErrors.accept(failure))
    } finally {
      setBusy(false)
    }
  }
  async function skip() {
    if (busy || !profile) return
    setBusy(true)
    setError(undefined)
    try {
      const saved = await skipOnboarding()
      setProfile(saved)
      updateOnboardingStep(saved.onboardingStep)
      await move(1, () => navigate(target, { replace: true }))
    } catch (failure) {
      setError(describeError(failure))
    } finally {
      setBusy(false)
    }
  }
  if (profile?.onboardingStep === 'COMPLETED') return <Navigate to={target} replace />
  if (profile?.onboardingStep === 'IDENTITY' && step === 'body') {
    const query = new URLSearchParams(location.search)
    query.set('step', 'identity')
    return <Navigate to={'/welcome?' + query.toString()} replace />
  }
  return (
    <Shell fullWidth footer={false} hideHeader>
      <section
        className={styles.complete + ' ' + styles.profileComplete}
        aria-labelledby="welcome-title"
      >
        <header className={styles.topbar + ' ' + styles.profileTopbar}>
          <Brand showName={false} />
          <div className={styles.githubIdentity + ' ' + styles.githubAccount}>
            <h2 className={styles.githubProvider}>{t(($) => $.welcome.accountReady)}</h2>
            <div className={styles.githubAvatar}>
              <Avatar name={displayName} url={profile?.avatarUrl ?? user?.avatarUrl} />
            </div>
            <div className={styles.githubDetails}>
              <dl className={styles.githubFacts}>
                {accountFacts.map(({ label, value }) => (
                  <AccountFact key={label} label={label} value={value} />
                ))}
              </dl>
            </div>
          </div>
        </header>
        <div className={styles.intro}>
          <h1 id="welcome-title">
            <Trans
              ns="account"
              i18nKey={($) => $.welcome.title}
              components={{ brand: <span className={styles.welcomeBrand} /> }}
            />
          </h1>
          <p>{t(($) => $.welcome.intro)}</p>
        </div>
        <aside className={styles.desktopJourney}>
          <WelcomeJourney stage={step} />
        </aside>
        <div className={styles.panel} ref={panel}>
          <p className={styles.stepLabel}>
            {t(($) => $.welcome.step, { step: step === 'identity' ? 1 : 2 })}
          </p>
          <h2 className={styles.profileTitle}>
            {step === 'identity' ? t(($) => $.welcome.profileTitle) : t(($) => $.welcome.bodyTitle)}
          </h2>
          <p>{t(($) => $.welcome.description)}</p>
          {!profile ? (
            !error && <LoadingState label={t(($) => $.welcome.loading)} />
          ) : (
            <form
              key={step}
              className={accountStyles.form}
              onInputCapture={fieldErrors.onInput}
              onInvalidCapture={fieldErrors.onInvalid}
              onSubmit={(event) => void save(event)}
            >
              <fieldset className={styles.fields} disabled={busy}>
                {step === 'identity' ? (
                  <>
                    <div className={styles.avatarRow}>
                      <div className={styles.avatar}>
                        <Avatar name={displayName} url={profile.avatarUrl} />
                      </div>
                      <div className={styles.avatarActions}>
                        <button type="button" className="secondary" disabled>
                          {t(($) => $.welcome.upload)}
                        </button>
                      </div>
                    </div>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.nickname)}
                      <input
                        {...fieldErrors.props('nickname')}
                        value={nickname}
                        required
                        maxLength={32}
                        onChange={(event) => setNickname(event.target.value)}
                      />
                      <FieldFeedback name="nickname" error={fieldErrors.fields.nickname} />
                    </label>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.email)}
                      <input
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        {...fieldErrors.props('email')}
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                      />
                      <FieldFeedback name="email" error={fieldErrors.fields.email} />
                    </label>
                  </>
                ) : (
                  <>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.gender)}
                      <select
                        {...fieldErrors.props('gender')}
                        value={gender}
                        onChange={(event) => setGender(event.target.value)}
                      >
                        <option value="">{t(($) => $.welcome.unset)}</option>
                        <option value="MALE">{t(($) => $.welcome.male)}</option>
                        <option value="FEMALE">{t(($) => $.welcome.female)}</option>
                        <option value="OTHER">{t(($) => $.welcome.other)}</option>
                      </select>
                      <FieldFeedback name="gender" error={fieldErrors.fields.gender} />
                    </label>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.birth)}
                      <input
                        type="date"
                        {...fieldErrors.props('birthDate')}
                        value={birthDate}
                        max={new Date().toLocaleDateString('en-CA')}
                        onChange={(event) => setBirthDate(event.target.value)}
                      />
                      <FieldFeedback name="birthDate" error={fieldErrors.fields.birthDate} />
                    </label>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.height)}
                      <input
                        type="number"
                        min="0.1"
                        max="300"
                        step="0.1"
                        {...fieldErrors.props('heightCm')}
                        value={height}
                        onChange={(event) => setHeight(event.target.value)}
                      />
                      <FieldFeedback name="heightCm" error={fieldErrors.fields.heightCm} />
                    </label>
                    <label className={accountStyles.field}>
                      {t(($) => $.welcome.weight)}
                      <input
                        type="number"
                        min="0.01"
                        max="1000"
                        step="0.01"
                        {...fieldErrors.props('weightKg')}
                        value={weight}
                        onChange={(event) => setWeight(event.target.value)}
                      />
                      <FieldFeedback name="weightKg" error={fieldErrors.fields.weightKg} />
                    </label>
                  </>
                )}
              </fieldset>
              <LoadingButton
                type="submit"
                busy={busy}
                disabled={busy}
                busyLabel={t(($) => $.welcome.saving)}
              >
                {step === 'body' ? t(($) => $.welcome.finish) : t(($) => $.welcome.save)}
              </LoadingButton>
              {step === 'body' && (
                <>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => void skip()}
                  >
                    {t(($) => $.welcome.skip)}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => next('identity')}
                  >
                    {t(($) => $.welcome.previous)}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
        <details className={styles.mobileJourney}>
          <summary>{t(($) => $.welcome.viewJourney)}</summary>
          <WelcomeJourney stage={step} />
        </details>
      </section>
    </Shell>
  )
}

function AccountFact({ label, value }: { label: string; value: string }) {
  const [text, setText] = useState({ value, previous: '', changing: false })
  const current = useRef<HTMLSpanElement>(null)
  const previous = useRef<HTMLSpanElement>(null)
  if (text.value !== value) setText({ value, previous: text.value, changing: true })
  const before = Array.from(text.previous)
  const after = Array.from(value)
  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start++
  let end = 0
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++
  const prefix = after.slice(0, start).join('')
  const suffix = end ? after.slice(-end).join('') : ''
  const added = after.slice(start, after.length - end).join('')
  const removed = before.slice(start, before.length - end).join('')

  useLayoutEffect(() => {
    if (!text.changing) return
    const finish = () =>
      setText((latest) => (latest === text ? { ...latest, changing: false } : latest))
    const element = current.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    const computed = getComputedStyle(element)
    const timing = computed.getPropertyValue('--motion-feedback').trim()
    const options = {
      duration: Number.parseFloat(timing) * (timing.endsWith('ms') ? 1 : 1000),
      easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
    }
    const entrance = element.animate([{ opacity: 0 }, { opacity: 1 }], options)
    const exit = previous.current?.animate([{ opacity: 1 }, { opacity: 0 }], options)
    entrance.onfinish = finish
    return () => {
      entrance.onfinish = null
      entrance.cancel()
      exit?.cancel()
    }
  }, [text])

  return value || text.changing ? (
    <div className={styles.accountFact}>
      <dt>{label}</dt>
      <dd className={styles.accountFactValue}>
        <span>
          {prefix}
          <span ref={current}>{added}</span>
          {suffix}
        </span>
        {text.changing && removed && (
          <span className={styles.accountFactPrevious} aria-hidden="true">
            <span className={styles.accountFactUnchanged}>{prefix}</span>
            <span ref={previous}>{removed}</span>
            <span className={styles.accountFactUnchanged}>{suffix}</span>
          </span>
        )}
      </dd>
    </div>
  ) : null
}
