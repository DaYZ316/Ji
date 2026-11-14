import { SearchSelect } from '@/shared/ui/SearchSelect'
import { FloatingField } from '@/shared/ui/FloatingField'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { DatePicker } from '@/shared/ui/DatePicker'
import { NumberField } from '@/shared/ui/NumberField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import {
  type FocusEvent,
  type FormEvent,
  type PointerEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { usePreferences } from '@/shared/lib/preferences'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { getProfile, type Profile, type ProfileInput, saveProfile } from './api'
import { ProfileReveal } from './ProfileReveal'
import { ProfileEntrance } from './profileEntrance'
import styles from './AccountPage.module.css'
import authStyles from './Account.module.css'
import welcomeStyles from './OAuth.module.css'
import board from './Profile.module.css'

// Forward actions reuse Welcome's submit: orange spreads from the pointer, or the center on keyboard focus.
function setSubmitOrigin(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--submit-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--submit-hover-y', `${event.clientY - rect.top}px`)
}

function centerSubmitOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--submit-hover-x', '50%')
  event.currentTarget.style.setProperty('--submit-hover-y', '50%')
}

function SubmitContent({ label }: { label: string }) {
  return (
    <span className={welcomeStyles.submitContent}>
      <span className={welcomeStyles.submitText}>{label}</span>
      {[0, 1].map((index) => (
        <svg
          key={index}
          className={index === 0 ? welcomeStyles.submitArrow : welcomeStyles.submitArrowIncoming}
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
  )
}

function BackArrow({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 12.243 3.757 8m0 0L8 3.757M3.757 8h8.486"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

// Numbers and tape use the same reading, rising for height and falling for weight.
function MeasurementReading({ value, unit }: { value: number; unit: 'cm' | 'kg' }) {
  const from = unit === 'cm' ? Math.max(1, value - 10) : Math.min(1000, value + 10)
  const [reading, setReading] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? value : from,
  )
  useEffect(() => {
    const root = document.documentElement
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let start: number | undefined

    function tick(now: number) {
      start ??= now + (unit === 'cm' ? 16 : 17) * 70
      const progress = Math.max(0, Math.min(1, (now - start) / 1000))
      setReading(progress === 1 ? value : from + (value - from) * (1 - (1 - progress) ** 3))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    function begin() {
      if (reduced.matches) {
        observer.disconnect()
        cancelAnimationFrame(frame)
        setReading(value)
        return
      }
      if (root.hasAttribute('data-startup')) {
        observer.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
        return
      }
      observer.disconnect()
      frame = requestAnimationFrame(tick)
    }

    const observer = new MutationObserver(begin)
    observer.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    reduced.addEventListener('change', begin)
    begin()
    return () => {
      observer.disconnect()
      reduced.removeEventListener('change', begin)
      cancelAnimationFrame(frame)
    }
  }, [from, unit, value])
  const precision = 10 ** (String(value).split('.')[1]?.length ?? 0)
  return (
    <>
      <span className={board.readingLine}>
        <span className={board.figure}>
          {reading === value ? value : Math.round(reading * precision) / precision}
        </span>
        <span className={board.unit}>{unit}</span>
      </span>
      <MeasureTape value={reading} />
    </>
  )
}

// Half-unit slots plus a fractional offset keep the fixed needle on the exact reading.
function MeasureTape({ value }: { value: number }) {
  const center = Math.round(value * 2) / 2
  const track = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    track.current?.style.setProperty('--tape-offset', String((center - value) * 2))
  }, [center, value])
  return (
    <span className={board.tape} aria-hidden="true">
      <span ref={track} className={board.tapeTrack}>
        {Array.from({ length: 61 }, (_, index) => {
          const mark = center + (index - 30) / 2
          const tick =
            mark < 0 || !Number.isInteger(mark)
              ? undefined
              : mark % 10 === 0
                ? 'major'
                : mark % 5 === 0
                  ? 'mid'
                  : 'minor'
          return (
            <span key={index} className={board.tapeSlot} data-tick={tick}>
              {tick === 'major' && <span className={board.tapeLabel}>{mark}</span>}
            </span>
          )
        })}
      </span>
      <span className={board.tapeNeedle} />
    </span>
  )
}

export function ProfileEditor({
  disabled,
  onBusyChange,
  accountSummary,
  onReadyChange,
}: {
  disabled: boolean
  onBusyChange: (busy: boolean) => void
  accountSummary: ReactNode
  onReadyChange: (ready: boolean) => void
}) {
  const { t } = useTranslation('account')
  const { t: trainingText } = useTranslation('training')
  const { theme } = usePreferences()
  const { updateNickname } = useCurrentUser()
  const ready = useContext(ProfileEntrance)
  const toast = useToast()
  const [profile, setProfile] = useState<Profile>()
  const [draft, setDraft] = useState<ProfileInput>()
  const [customGoal, setCustomGoal] = useState(false)
  const [customLocation, setCustomLocation] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  const fieldErrors = useFieldErrors([
    'nickname',
    'email',
    'gender',
    'birthDate',
    'heightCm',
    'weightKg',
    'trainingGoal',
    'trainingExperience',
    'trainingLocation',
    'trainingLimitations',
  ])
  const { fields } = fieldErrors
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const nicknameInput = useRef<HTMLInputElement>(null)
  const editHover = useCircleHover(editing)
  const editButton = editHover.ref
  const dialog = useRef<HTMLDialogElement>(null)
  const wasEditing = useRef(false)
  const pending = useRef(false)
  const request = useRef<AbortController | null>(null)
  useStartupTask('profile-data', !!profile || !!error)
  useErrorNotification('profile', error, 'save')
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!editing) {
      node.close()
      if (wasEditing.current) editButton.current?.focus()
      wasEditing.current = false
      return
    }
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    nicknameInput.current?.focus()
    wasEditing.current = true
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
    }
  }, [editing, editButton])
  useEffect(() => {
    const controller = new AbortController()
    getProfile(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setProfile(value)
          setDraft(value)
          onReadyChange(true)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(describeError(failure))
          onReadyChange(true)
        }
      })
    return () => {
      controller.abort()
      request.current?.abort()
    }
  }, [onReadyChange])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || !draft || disabled || pending.current) return
    pending.current = true
    setSaving(true)
    onBusyChange(true)
    setError(undefined)
    fieldErrors.clear()
    toast.dismiss('profile')
    const controller = new AbortController()
    request.current = controller
    try {
      const result = await saveProfile(draft, controller.signal)
      if (controller.signal.aborted) return
      setProfile(result)
      setDraft(result)
      updateNickname(result.nickname)
      setEditing(false)
      toast.show({
        id: 'profile-saved',
        tone: 'success',
        title: (
          <LocalizedText ns="accountFeedback">
            {(text) => text(($) => $.profileSaved)}
          </LocalizedText>
        ),
      })
    } catch (failure) {
      if (controller.signal.aborted) return
      setError(fieldErrors.accept(failure))
    } finally {
      pending.current = false
      if (!controller.signal.aborted) {
        setSaving(false)
        onBusyChange(false)
      }
    }
  }

  function cancelEditing() {
    if (pending.current) return
    setDraft(profile)
    fieldErrors.clear()
    setError(undefined)
    toast.dismiss('profile')
    setEditing(false)
  }

  const feedback = (field: string) => <FieldFeedback name={field} error={fields[field]} />
  const trainingGoals: string[] = [
    trainingText(($) => $.ai.requirements.goals.muscle),
    trainingText(($) => $.ai.requirements.goals.strength),
    trainingText(($) => $.ai.requirements.goals.endurance),
    trainingText(($) => $.ai.requirements.goals.fatLoss),
    trainingText(($) => $.ai.requirements.goals.habit),
  ]
  const trainingLocations: string[] = [
    trainingText(($) => $.ai.requirements.home),
    trainingText(($) => $.ai.requirements.gym),
    trainingText(($) => $.ai.requirements.outdoor),
  ]
  const showCustomGoal =
    customGoal || (!!draft?.trainingGoal && !trainingGoals.includes(draft.trainingGoal))
  const showCustomLocation =
    customLocation ||
    (!!draft?.trainingLocation && !trainingLocations.includes(draft.trainingLocation))

  return (
    <>
      <div className={board.cardDetails}>
        <div className={board.profileTitle}>
          <div>
            <h2 id="edit-profile-title">{t(($) => $.profile.title)}</h2>
          </div>
          <button
            {...editHover}
            id="profile-edit"
            type="button"
            className={`${board.editButton} ${board.profileEditButton}`}
            disabled={disabled || editing || !draft || !ready}
            aria-expanded={editing}
            aria-controls="profile-editor"
            aria-haspopup="dialog"
            aria-label={t(($) => $.profile.edit)}
            onClick={() => {
              setCustomGoal(!!draft?.trainingGoal && !trainingGoals.includes(draft.trainingGoal))
              setCustomLocation(
                !!draft?.trainingLocation && !trainingLocations.includes(draft.trainingLocation),
              )
              setEditing(true)
            }}
          >
            <span className={board.profileEditIcon}>
              <img src={`/brand/ji-edit-${theme}.svg`} alt="" width="28" height="28" />
              <svg className={board.profileEditHoverIcon} viewBox="0 0 80 80" aria-hidden="true">
                <path d="M55.4 12.7C58.2 9.6 61.7 9.1 64.6 11.8L70.5 17.5C73 19.9 73.2 23.4 70.7 26.1L64.6 32.7C65.1 28.6 63.3 26.5 61.1 24.3L54.6 18.2C52.6 16.4 53.1 15.1 55.4 12.7Z" />
              </svg>
              <svg className={board.profileEditStroke} viewBox="0 0 80 80" aria-hidden="true">
                <path d="M10.4 70C9.8 73.2 14.5 75.1 22.3 73.5 36.2 70.8 50.7 63.4 61.5 62.5 67.5 62 71.7 64.4 72.2 68.7 70.1 65.3 65.6 65 60.8 66.4 48.6 70 36.7 76.1 23.3 77.3 14 78.2 8.7 75.7 10.4 70Z" />
              </svg>
            </span>
          </button>
        </div>
        <dl className={board.personalDetails}>
          <div className={board.detail} data-empty={profile?.birthDate == null || undefined}>
            <dt>{t(($) => $.profile.birthDateLabel)}</dt>
            <dd>
              <ProfileReveal>{profile?.birthDate ?? t(($) => $.profile.unset)}</ProfileReveal>
            </dd>
          </div>
          <div className={board.detail} data-empty={profile?.gender == null || undefined}>
            <dt>{t(($) => $.profile.genderLabel)}</dt>
            <dd>
              <ProfileReveal>
                {profile?.gender === 'MALE'
                  ? t(($) => $.profile.male)
                  : profile?.gender === 'FEMALE'
                    ? t(($) => $.profile.female)
                    : profile?.gender === 'OTHER'
                      ? t(($) => $.profile.other)
                      : t(($) => $.profile.unset)}
              </ProfileReveal>
            </dd>
          </div>
          <div className={board.detail} data-empty={!profile?.email || undefined}>
            <dt>{t(($) => $.profile.emailLabel)}</dt>
            <dd>
              <ProfileReveal>{profile?.email || t(($) => $.profile.unset)}</ProfileReveal>
            </dd>
          </div>
          <div
            className={board.detail}
            data-empty={!profile?.trainingGoal || undefined}
            lang="zh-CN"
          >
            <dt>{trainingText(($) => $.ai.requirements.goal)}</dt>
            <dd>
              <ProfileReveal>{profile?.trainingGoal || t(($) => $.profile.unset)}</ProfileReveal>
            </dd>
          </div>
          <div
            className={board.detail}
            data-empty={!profile?.trainingExperience || undefined}
            lang="zh-CN"
          >
            <dt>{trainingText(($) => $.ai.requirements.experience)}</dt>
            <dd>
              <ProfileReveal>
                {profile?.trainingExperience === 'BEGINNER'
                  ? trainingText(($) => $.ai.requirements.experiences.beginner)
                  : profile?.trainingExperience === 'SOME'
                    ? trainingText(($) => $.ai.requirements.experiences.some)
                    : profile?.trainingExperience === 'REGULAR'
                      ? trainingText(($) => $.ai.requirements.experiences.regular)
                      : t(($) => $.profile.unset)}
              </ProfileReveal>
            </dd>
          </div>
        </dl>
        {accountSummary}
      </div>
      <section className={board.profileSection} aria-labelledby="edit-profile-title">
        <div>
          <dl className={board.metrics}>
            <div className={board.metric}>
              <dt>{t(($) => $.profile.heightLabel)}</dt>
              <dd>
                <ProfileReveal shape="rectangle">
                  {!ready || !profile ? (
                    t(($) => $.profile.unset)
                  ) : profile?.heightCm == null ? (
                    <>
                      <span className={board.readingLine}>
                        <span className={board.figure}>0</span>
                        <span className={board.unit}>cm</span>
                      </span>
                      <MeasureTape value={0} />
                    </>
                  ) : (
                    <MeasurementReading value={profile.heightCm} unit="cm" />
                  )}
                </ProfileReveal>
              </dd>
            </div>
            <div className={board.metric}>
              <dt>{t(($) => $.profile.weightLabel)}</dt>
              <dd>
                <ProfileReveal shape="rectangle">
                  {!ready || !profile ? (
                    t(($) => $.profile.unset)
                  ) : profile?.weightKg == null ? (
                    <>
                      <span className={board.readingLine}>
                        <span className={board.figure}>0</span>
                        <span className={board.unit}>kg</span>
                      </span>
                      <MeasureTape value={0} />
                    </>
                  ) : (
                    <MeasurementReading value={profile.weightKg} unit="kg" />
                  )}
                </ProfileReveal>
              </dd>
            </div>
          </dl>
          <dl className={board.trainingDetails}>
            <div
              className={board.detail}
              data-empty={!profile?.trainingLocation || undefined}
              lang="zh-CN"
            >
              <dt>{trainingText(($) => $.ai.requirements.usualLocation)}</dt>
              <dd>
                <ProfileReveal>
                  {profile?.trainingLocation || t(($) => $.profile.unset)}
                </ProfileReveal>
              </dd>
            </div>
            <div
              className={board.detail}
              data-empty={!profile?.trainingLimitations || undefined}
              lang="zh-CN"
            >
              <dt>{trainingText(($) => $.ai.requirements.longTermLimitations)}</dt>
              <dd>
                <ProfileReveal>
                  {profile?.trainingLimitations || t(($) => $.profile.unset)}
                </ProfileReveal>
              </dd>
            </div>
          </dl>
          <dialog
            ref={dialog}
            id="profile-editor"
            className={board.editDialog}
            aria-labelledby="profile-dialog-title"
            aria-describedby="profile-dialog-description"
            onCancel={(event) => {
              event.preventDefault()
              cancelEditing()
            }}
          >
            {draft && (
              <>
                <div className={board.dialogHeading}>
                  <div>
                    <h2 id="profile-dialog-title">{t(($) => $.profile.edit)}</h2>
                    <p id="profile-dialog-description">{t(($) => $.profile.description)}</p>
                  </div>
                  <button
                    type="button"
                    className={board.editButton}
                    disabled={saving}
                    aria-label={t(($) => $.profile.cancel)}
                    onClick={cancelEditing}
                  >
                    <CloseIcon />
                  </button>
                </div>
                <form
                  className={board.dialogForm}
                  onInputCapture={fieldErrors.onInput}
                  onInvalidCapture={fieldErrors.onInvalid}
                  onSubmit={(event) => void save(event)}
                >
                  <fieldset
                    className={`${styles.profileFields} ${board.dialogFields}`}
                    disabled={disabled || saving}
                  >
                    <div className={styles.field + ' ' + styles.nicknameField}>
                      <FloatingField label={t(($) => $.profile.nickname)}>
                        <input
                          ref={nicknameInput}
                          id="profile-nickname"
                          autoComplete="nickname"
                          maxLength={32}
                          value={draft.nickname ?? ''}
                          onChange={(event) =>
                            setDraft({ ...draft, nickname: event.target.value || null })
                          }
                          {...fieldErrors.props('nickname')}
                        />
                      </FloatingField>
                      {feedback('nickname')}
                    </div>
                    <div className={styles.field}>
                      <FloatingField label={t(($) => $.profile.email)}>
                        <input
                          id="profile-email"
                          type="email"
                          autoComplete="email"
                          maxLength={254}
                          value={draft.email ?? ''}
                          onChange={(event) =>
                            setDraft({ ...draft, email: event.target.value || null })
                          }
                          {...fieldErrors.props('email')}
                        />
                      </FloatingField>
                      {feedback('email')}
                    </div>
                    <div className={styles.field}>
                      <FloatingField label={t(($) => $.profile.gender)}>
                        <SearchSelect
                          id="profile-gender"
                          value={draft.gender ?? ''}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              gender: (event.target.value || null) as Profile['gender'],
                            })
                          }
                          {...fieldErrors.props('gender')}
                        >
                          <option value="">{t(($) => $.profile.unset)}</option>
                          <option value="MALE">{t(($) => $.profile.male)}</option>
                          <option value="FEMALE">{t(($) => $.profile.female)}</option>
                          <option value="OTHER">{t(($) => $.profile.other)}</option>
                        </SearchSelect>
                      </FloatingField>
                      {feedback('gender')}
                    </div>
                    <div className={styles.field}>
                      <DatePicker
                        label={t(($) => $.profile.birthDate)}
                        id="profile-birthDate"
                        value={draft.birthDate ?? ''}
                        max={new Date().toLocaleDateString('en-CA')}
                        onValueChange={(value) => {
                          setDraft({ ...draft, birthDate: value || null })
                          fieldErrors.clear('birthDate')
                        }}
                        {...fieldErrors.props('birthDate')}
                      />
                      {feedback('birthDate')}
                    </div>
                    <div className={styles.field}>
                      <NumberField
                        label={t(($) => $.profile.height)}
                        unit="cm"
                        id="profile-heightCm"
                        min="1"
                        max="300"
                        step="1"
                        pickerDefaultValue={draft.gender === 'FEMALE' ? 158 : 170}
                        value={draft.heightCm ?? ''}
                        onValueChange={(value) => {
                          setDraft({ ...draft, heightCm: value === '' ? null : Number(value) })
                          fieldErrors.clear('heightCm')
                        }}
                        {...fieldErrors.props('heightCm')}
                      />
                      {feedback('heightCm')}
                    </div>
                    <div className={styles.field}>
                      <NumberField
                        label={t(($) => $.profile.weight)}
                        unit="kg"
                        id="profile-weightKg"
                        pickerDefaultValue={draft.gender === 'FEMALE' ? 59 : 70}
                        min="1"
                        max="1000"
                        step="1"
                        value={draft.weightKg ?? ''}
                        onValueChange={(value) => {
                          setDraft({ ...draft, weightKg: value === '' ? null : Number(value) })
                          fieldErrors.clear('weightKg')
                        }}
                        {...fieldErrors.props('weightKg')}
                      />
                      {feedback('weightKg')}
                    </div>
                    <section
                      className={board.trainingFields}
                      lang="zh-CN"
                      aria-labelledby="profile-training-title"
                      aria-describedby="profile-training-description"
                    >
                      <div className={board.trainingHeading}>
                        <h3 id="profile-training-title">
                          {trainingText(($) => $.ai.requirements.profileTitle)}
                        </h3>
                        <p id="profile-training-description">
                          {trainingText(($) => $.ai.requirements.profileNote)}
                        </p>
                      </div>
                      <div className={styles.field} lang="zh-CN">
                        <FloatingField label={trainingText(($) => $.ai.requirements.goal)}>
                          <SearchSelect
                            id="profile-trainingGoal"
                            value={showCustomGoal ? 'custom' : (draft.trainingGoal ?? '')}
                            onChange={(event) => {
                              const value = event.target.value
                              setCustomGoal(value === 'custom')
                              setDraft({
                                ...draft,
                                trainingGoal: value === 'custom' ? null : value || null,
                              })
                              fieldErrors.clear('trainingGoal')
                            }}
                            {...(!showCustomGoal ? fieldErrors.props('trainingGoal') : {})}
                          >
                            <option value="">{t(($) => $.profile.unset)}</option>
                            {trainingGoals.map((goal) => (
                              <option key={goal} value={goal}>
                                {goal}
                              </option>
                            ))}
                            <option value="custom">
                              {trainingText(($) => $.ai.requirements.other)}
                            </option>
                          </SearchSelect>
                        </FloatingField>
                        {showCustomGoal && (
                          <FloatingField label={trainingText(($) => $.ai.requirements.customGoal)}>
                            <input
                              id="profile-trainingGoal-custom"
                              maxLength={200}
                              value={draft.trainingGoal ?? ''}
                              placeholder={trainingText(($) => $.ai.requirements.goalHint)}
                              onChange={(event) =>
                                setDraft({ ...draft, trainingGoal: event.target.value || null })
                              }
                              {...fieldErrors.props('trainingGoal')}
                            />
                          </FloatingField>
                        )}
                        {feedback('trainingGoal')}
                      </div>
                      <div className={styles.field} lang="zh-CN">
                        <FloatingField label={trainingText(($) => $.ai.requirements.experience)}>
                          <SearchSelect
                            id="profile-trainingExperience"
                            value={draft.trainingExperience ?? ''}
                            onChange={(event) =>
                              setDraft({
                                ...draft,
                                trainingExperience: (event.target.value ||
                                  null) as Profile['trainingExperience'],
                              })
                            }
                            {...fieldErrors.props('trainingExperience')}
                          >
                            <option value="">{t(($) => $.profile.unset)}</option>
                            <option value="BEGINNER">
                              {trainingText(($) => $.ai.requirements.experiences.beginner)}
                            </option>
                            <option value="SOME">
                              {trainingText(($) => $.ai.requirements.experiences.some)}
                            </option>
                            <option value="REGULAR">
                              {trainingText(($) => $.ai.requirements.experiences.regular)}
                            </option>
                          </SearchSelect>
                        </FloatingField>
                        {feedback('trainingExperience')}
                      </div>
                      <div className={`${styles.field} ${board.trainingWideField}`}>
                        <FloatingField label={trainingText(($) => $.ai.requirements.usualLocation)}>
                          <SearchSelect
                            id="profile-trainingLocation"
                            value={showCustomLocation ? 'custom' : (draft.trainingLocation ?? '')}
                            onChange={(event) => {
                              const value = event.target.value
                              setCustomLocation(value === 'custom')
                              setDraft({
                                ...draft,
                                trainingLocation: value === 'custom' ? null : value || null,
                              })
                              fieldErrors.clear('trainingLocation')
                            }}
                            {...(!showCustomLocation ? fieldErrors.props('trainingLocation') : {})}
                          >
                            <option value="">{t(($) => $.profile.unset)}</option>
                            {trainingLocations.map((location) => (
                              <option key={location} value={location}>
                                {location}
                              </option>
                            ))}
                            <option value="custom">
                              {trainingText(($) => $.ai.requirements.other)}
                            </option>
                          </SearchSelect>
                        </FloatingField>
                        {showCustomLocation && (
                          <FloatingField
                            label={trainingText(($) => $.ai.requirements.customLocation)}
                          >
                            <input
                              id="profile-trainingLocation-custom"
                              maxLength={200}
                              value={draft.trainingLocation ?? ''}
                              placeholder={trainingText(($) => $.ai.requirements.locationHint)}
                              onChange={(event) =>
                                setDraft({
                                  ...draft,
                                  trainingLocation: event.target.value || null,
                                })
                              }
                              {...fieldErrors.props('trainingLocation')}
                            />
                          </FloatingField>
                        )}
                        {feedback('trainingLocation')}
                      </div>
                      <div className={`${styles.field} ${board.trainingWideField}`}>
                        <FloatingField
                          label={trainingText(($) => $.ai.requirements.longTermLimitations)}
                        >
                          <textarea
                            id="profile-trainingLimitations"
                            rows={3}
                            maxLength={500}
                            value={draft.trainingLimitations ?? ''}
                            placeholder={trainingText(
                              ($) => $.ai.requirements.longTermLimitationsHint,
                            )}
                            onChange={(event) =>
                              setDraft({
                                ...draft,
                                trainingLimitations: event.target.value || null,
                              })
                            }
                            {...fieldErrors.props('trainingLimitations')}
                          />
                        </FloatingField>
                        {feedback('trainingLimitations')}
                      </div>
                    </section>
                  </fieldset>
                  <div className={board.dialogActions}>
                    <button
                      id="profile-cancel"
                      type="button"
                      className={authStyles.back + ' ' + board.inlineBack}
                      disabled={disabled || saving}
                      onClick={cancelEditing}
                    >
                      <BackArrow className={authStyles.backArrow} />
                      <span className={authStyles.backText}>{t(($) => $.profile.cancel)}</span>
                      <BackArrow className={authStyles.backArrowNext} />
                    </button>
                    <LoadingButton
                      className={welcomeStyles.submitButton}
                      busy={saving}
                      disabled={disabled || saving}
                      busyLabel={t(($) => $.profile.saving)}
                      onPointerEnter={setSubmitOrigin}
                      onFocus={centerSubmitOrigin}
                    >
                      <SubmitContent label={t(($) => $.profile.save)} />
                    </LoadingButton>
                  </div>
                </form>
              </>
            )}
          </dialog>
        </div>
      </section>
    </>
  )
}
