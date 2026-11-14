import { SearchSelect } from '@/shared/ui/SearchSelect'
import { getLocale } from '@/shared/i18n/i18n'
import { FloatingField } from '@/shared/ui/FloatingField'
import { DatePicker } from '@/shared/ui/DatePicker'
import { NumberField } from '@/shared/ui/NumberField'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { transitionNavigation } from '@/shared/ui/startup/transitionNavigation'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { type FormEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { describeError, logout } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Shell } from '@/shared/layout/Shell'
import { Avatar } from '@/shared/ui/Avatar'
import { Brand } from '@/shared/ui/Brand'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import {
  getProfile,
  type Profile,
  saveOnboardingBody,
  saveOnboardingIdentity,
  skipOnboarding,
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
  const { t } = useTranslation('welcome')
  const { t: commonText } = useTranslation('common')
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const step = params.get('step') === 'body' ? 'body' : 'identity'
  const { panel, move } = useWelcomeStepMotion(
    step,
    (location.state as { welcomeSlide?: boolean } | null)?.welcomeSlide === true,
  )
  const { account, avatar, facts } = useAvatarMotion()
  const topbarReveal = useReveal<HTMLElement>()
  const introReveal = useReveal<HTMLDivElement>()
  const desktopJourneyReveal = useReveal<HTMLElement>()
  const mobileJourneyReveal = useReveal<HTMLDetailsElement>()
  const page = useRef<HTMLElement>(null)
  const infoCollapsed = useInfoCardAvoidance(account, page)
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
  const [previewEditing, setPreviewEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState<ErrorDescription>()
  const [error, setError] = useState<ErrorDescription>()
  useStartupTask('welcomeProfile', !!profile || !!error)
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
  useErrorNotification('welcome-logout', logoutError)
  const focusedStep = useRef(step)
  useEffect(() => {
    // Each step remounts the form; wait until saving ends so the new first field is enabled.
    if (busy || focusedStep.current === step) return
    focusedStep.current = step
    panel.current?.querySelector<HTMLElement>('input:not([type="hidden"]), select')?.focus()
  }, [busy, panel, step])
  useEffect(() => {
    const controller = new AbortController()
    getProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setPreviewEditing(false)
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

  async function next(nextStep: 'identity' | 'body') {
    setPreviewEditing(false)
    setError(undefined)
    fieldErrors.clear()
    const query = new URLSearchParams(location.search)
    query.set('step', nextStep)
    query.delete('name')
    await move(nextStep === 'body' ? 1 : -1, () => navigate('/welcome?' + query.toString()))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || signingOut || !profile) return
    if (step === 'identity' && !nickname.trim()) {
      fieldErrors.set('nickname', { kind: 'local', key: 'required' })
      event.currentTarget.querySelector<HTMLInputElement>('[name="nickname"]')?.focus()
      return
    }
    setBusy(true)
    setPreviewEditing(false)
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
      if (saved.onboardingStep !== 'COMPLETED' && step === 'identity') await next('body')
      else await move(1, () => transitionNavigation(() => navigate(target, { replace: true })))
    } catch (failure) {
      setError(fieldErrors.accept(failure))
    } finally {
      setBusy(false)
    }
  }

  async function skip() {
    if (busy || signingOut || !profile) return
    setBusy(true)
    setError(undefined)
    try {
      const saved = await skipOnboarding()
      setProfile(saved)
      updateOnboardingStep(saved.onboardingStep)
      await move(1, () => transitionNavigation(() => navigate(target, { replace: true })))
    } catch (failure) {
      setError(describeError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function exit() {
    if (busy || signingOut) return
    setSigningOut(true)
    setLogoutError(undefined)
    try {
      await logout()
      await navigate('/login', { replace: true })
    } catch (failure) {
      setLogoutError(describeError(failure))
    } finally {
      setSigningOut(false)
    }
  }

  // Saved completion stays on screen until the explicit exit transition navigates away.
  if (!busy && profile?.onboardingStep === 'COMPLETED') return <Navigate to={target} replace />
  if (profile?.onboardingStep === 'IDENTITY' && step === 'body') {
    const query = new URLSearchParams(location.search)
    query.set('step', 'identity')
    return <Navigate to={'/welcome?' + query.toString()} replace />
  }
  return (
    <Shell fullWidth footer={false} hideHeader contentLang={getLocale()}>
      <section
        ref={page}
        className={styles.complete + ' ' + styles.profileComplete}
        aria-labelledby="welcome-title"
      >
        <header ref={topbarReveal} className={styles.topbar + ' ' + styles.profileTopbar}>
          <button
            type="button"
            className={accountStyles.back + ' ' + styles.back}
            disabled={busy || signingOut}
            aria-busy={signingOut}
            onClick={() => void exit()}
          >
            <svg
              className={accountStyles.backArrow}
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span className={accountStyles.backText}>
              {signingOut
                ? commonText(($) => $.loading.signingOut)
                : commonText(($) => $.actions.logout)}
            </span>
            <svg
              className={accountStyles.backArrowNext}
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <div
            ref={account}
            className={styles.githubIdentity + ' ' + styles.githubAccount}
            data-collapsed={infoCollapsed}
            inert={infoCollapsed}
            aria-hidden={infoCollapsed}
          >
            <h2 className={styles.githubProvider}>{t(($) => $.welcome.accountInfo)}</h2>
            <div ref={avatar} className={styles.githubAvatar}>
              <Avatar seed={user?.id} url={profile?.avatarUrl ?? user?.avatarUrl} />
            </div>
            <div className={styles.githubDetails}>
              <dl ref={facts} className={styles.githubFacts}>
                {accountFacts.map(({ label, value }) => (
                  <AccountFact key={label} label={label} value={value} editing={previewEditing} />
                ))}
              </dl>
            </div>
          </div>
        </header>
        <div ref={introReveal} className={styles.intro}>
          <div className={styles.welcomeLogo}>
            <Brand showName={false} />
          </div>
          <h1 id="welcome-title">
            <Trans
              ns="welcome"
              i18nKey={($) => $.welcome.title}
              components={{ brand: <span className={styles.welcomeBrand} /> }}
            />
          </h1>
          <p>{t(($) => $.welcome.intro)}</p>
        </div>
        <aside ref={desktopJourneyReveal} className={styles.desktopJourney}>
          <WelcomeJourney stage={step} />
        </aside>
        <div className={styles.panel} ref={panel}>
          <div className={styles.profileHeading}>
            <div className={styles.headingRow}>
              {step === 'body' && (
                <button
                  type="button"
                  className={accountStyles.back + ' ' + styles.back}
                  disabled={busy || signingOut}
                  onClick={() => void next('identity')}
                >
                  <svg
                    className={accountStyles.backArrow}
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className={accountStyles.backText}>{t(($) => $.welcome.previous)}</span>
                  <svg
                    className={accountStyles.backArrowNext}
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
              <h2 className={styles.profileTitle}>
                {step === 'identity'
                  ? t(($) => $.welcome.profileTitle)
                  : t(($) => $.welcome.bodyTitle)}
              </h2>
            </div>
            <span className={styles.stepLabel}>
              <span className={styles.currentStep}>{step === 'identity' ? 1 : 2}</span>
              <span>/ 2</span>
            </span>
          </div>
          <p>{t(($) => $.welcome.description)}</p>
          {!profile ? (
            !error && <LoadingState label={t(($) => $.welcome.loading)} />
          ) : (
            <form
              key={step}
              className={accountStyles.form}
              onChangeCapture={() => setPreviewEditing(true)}
              onInputCapture={fieldErrors.onInput}
              onInvalidCapture={fieldErrors.onInvalid}
              onSubmit={(event) => void save(event)}
            >
              <fieldset className={styles.fields} disabled={busy || signingOut}>
                {step === 'identity' ? (
                  <>
                    <div className={styles.avatarRow}>
                      <div className={styles.avatar}>
                        <Avatar seed={user?.id} url={profile.avatarUrl} />
                      </div>
                      <div className={styles.avatarActions}>
                        <button type="button" className="secondary" disabled>
                          {t(($) => $.welcome.upload)}
                        </button>
                      </div>
                    </div>
                    <div data-field className={accountStyles.field}>
                      <FloatingField label={t(($) => $.welcome.nickname)}>
                        <input
                          {...fieldErrors.props('nickname')}
                          value={nickname}
                          required
                          maxLength={32}
                          onChange={(event) => setNickname(event.target.value)}
                        />
                      </FloatingField>
                      <FieldFeedback name="nickname" error={fieldErrors.fields.nickname} />
                    </div>
                    <div data-field className={accountStyles.field}>
                      <FloatingField label={t(($) => $.welcome.email)}>
                        <input
                          type="email"
                          autoComplete="email"
                          maxLength={254}
                          {...fieldErrors.props('email')}
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                        />
                      </FloatingField>
                      <FieldFeedback name="email" error={fieldErrors.fields.email} />
                    </div>
                  </>
                ) : (
                  <>
                    <div data-field className={accountStyles.field}>
                      <FloatingField label={t(($) => $.welcome.gender)}>
                        <SearchSelect
                          {...fieldErrors.props('gender')}
                          value={gender}
                          onChange={(event) => setGender(event.target.value)}
                        >
                          <option value="">{t(($) => $.welcome.unset)}</option>
                          <option value="MALE">{t(($) => $.welcome.male)}</option>
                          <option value="FEMALE">{t(($) => $.welcome.female)}</option>
                          <option value="OTHER">{t(($) => $.welcome.other)}</option>
                        </SearchSelect>
                      </FloatingField>
                      <FieldFeedback name="gender" error={fieldErrors.fields.gender} />
                    </div>
                    <div data-field className={accountStyles.field}>
                      <DatePicker
                        openOnInputClick
                        label={t(($) => $.welcome.birth)}
                        {...fieldErrors.props('birthDate')}
                        value={birthDate}
                        max={new Date().toLocaleDateString('en-CA')}
                        onValueChange={(value) => {
                          setPreviewEditing(true)
                          setBirthDate(value)
                          fieldErrors.clear('birthDate')
                        }}
                      />
                      <FieldFeedback name="birthDate" error={fieldErrors.fields.birthDate} />
                    </div>
                    <div data-field className={accountStyles.field}>
                      <NumberField
                        label={t(($) => $.welcome.height)}
                        unit="cm"
                        min="1"
                        max="300"
                        step="1"
                        pickerDefaultValue={gender === 'FEMALE' ? 158 : 170}
                        {...fieldErrors.props('heightCm')}
                        value={height}
                        onValueChange={(value) => {
                          setPreviewEditing(true)
                          setHeight(value)
                          fieldErrors.clear('heightCm')
                        }}
                      />
                      <FieldFeedback name="heightCm" error={fieldErrors.fields.heightCm} />
                    </div>
                    <div data-field className={accountStyles.field}>
                      <NumberField
                        label={t(($) => $.welcome.weight)}
                        unit="kg"
                        pickerDefaultValue={gender === 'FEMALE' ? 59 : 70}
                        min="1"
                        max="1000"
                        step="1"
                        {...fieldErrors.props('weightKg')}
                        value={weight}
                        onValueChange={(value) => {
                          setPreviewEditing(true)
                          setWeight(value)
                          fieldErrors.clear('weightKg')
                        }}
                      />
                      <FieldFeedback name="weightKg" error={fieldErrors.fields.weightKg} />
                    </div>
                  </>
                )}
              </fieldset>
              <LoadingButton
                type="submit"
                className={styles.submitButton}
                busy={busy}
                disabled={busy || signingOut}
                busyLabel={t(($) => $.welcome.saving)}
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
                    {step === 'body' ? t(($) => $.welcome.finish) : t(($) => $.welcome.save)}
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
              {step === 'body' && (
                <TextButton
                  className={styles.skipButton}
                  disabled={busy || signingOut}
                  onClick={() => void skip()}
                >
                  {t(($) => $.welcome.skip)}
                </TextButton>
              )}
            </form>
          )}
        </div>
        <details ref={mobileJourneyReveal} className={styles.mobileJourney}>
          <summary>{t(($) => $.welcome.viewJourney)}</summary>
          <WelcomeJourney stage={step} />
        </details>
      </section>
    </Shell>
  )
}

function useInfoCardAvoidance(
  account: RefObject<HTMLElement | null>,
  page: RefObject<HTMLElement | null>,
) {
  const [collapsed, setCollapsed] = useState(false)

  useLayoutEffect(() => {
    const element = account.current
    const content = page.current
    if (!element || !content) return
    const targets = [
      ...content.querySelectorAll<HTMLElement>(
        `.${styles.intro} > *, .${styles.panel}, .${styles.desktopJourney}, .${styles.mobileJourney}`,
      ),
    ]
    let hidden = false
    let frame = 0

    function update() {
      frame = 0
      if (!element || !element.isConnected) return
      const rect = element.getBoundingClientRect()
      const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform)
      // Compare against the expanded position, including while the card is sliding out.
      const left = rect.left - transform.m41
      const top = rect.top - transform.m42
      const right = left + rect.width
      const bottom = top + rect.height
      const gap = hidden ? 24 : 12
      const activeTargets = [
        ...targets,
        ...document.querySelectorAll<HTMLElement>(
          '[data-date-picker-popup]:popover-open, [data-number-picker-popup]:popover-open',
        ),
      ]
      const next = activeTargets.some((target) => {
        const bounds = target.getBoundingClientRect()
        return (
          bounds.width > 0 &&
          bounds.height > 0 &&
          bounds.left < right + gap &&
          bounds.right > left - gap &&
          bounds.top < bottom + gap &&
          bounds.bottom > top - gap
        )
      })
      if (next === hidden) return
      hidden = next
      setCollapsed(next)
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    observer.observe(content)
    targets.forEach((target) => observer.observe(target))
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('toggle', schedule, true)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    update()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('toggle', schedule, true)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [account, page])

  return collapsed
}

function useAvatarMotion() {
  const account = useRef<HTMLDivElement>(null)
  const avatar = useRef<HTMLDivElement>(null)
  const facts = useRef<HTMLDListElement>(null)

  useLayoutEffect(() => {
    const element = avatar.current
    const container = account.current
    const details = facts.current
    if (!element || !container || !details) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let position = { x: element.offsetLeft, y: element.offsetTop }
    let animation: Animation | undefined

    function stop() {
      if (!animation) return
      animation.onfinish = null
      animation.cancel()
      animation.effect = null
      animation = undefined
    }

    function update() {
      if (!element || !element.isConnected) return
      const next = { x: element.offsetLeft, y: element.offsetTop }
      if (motion.matches) {
        stop()
        position = next
        return
      }
      if (next.x === position.x && next.y === position.y) return
      const computed = getComputedStyle(element)
      const transform = new DOMMatrixReadOnly(computed.transform)
      const x = position.x - next.x + transform.m41
      const y = position.y - next.y + transform.m42
      position = next
      stop()
      if (typeof element.animate !== 'function') return
      const timing = computed.getPropertyValue('--motion-move').trim()
      const duration = Number.parseFloat(timing) * (timing.endsWith('ms') ? 1 : 1000)
      animation = element.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }],
        {
          duration: Number.isFinite(duration) ? duration : 300,
          easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
        },
      )
      animation.onfinish = stop
    }

    const observer = new ResizeObserver(update)
    observer.observe(container)
    observer.observe(details)
    window.addEventListener('resize', update)
    motion.addEventListener('change', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      motion.removeEventListener('change', update)
      stop()
    }
  }, [])

  return { account, avatar, facts }
}

function AccountFact({
  label,
  value,
  editing,
}: {
  label: string
  value: string
  editing: boolean
}) {
  const [text, setText] = useState({ value, previous: '', changing: false })
  const current = useRef<HTMLSpanElement>(null)
  const previous = useRef<HTMLSpanElement>(null)
  if (text.value !== value) setText({ value, previous: text.value, changing: editing })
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
    const options: KeyframeAnimationOptions = {
      duration: Number.parseFloat(timing) * (timing.endsWith('ms') ? 1 : 1000),
      easing: computed.getPropertyValue('--ease-out').trim() || 'ease-out',
      fill: 'forwards',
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
    <div className={styles.accountFact} data-editing={editing} data-visible={!!value}>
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
