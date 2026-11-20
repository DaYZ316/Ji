import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'
import { DatePicker } from '@/shared/ui/DatePicker'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { TextButton } from '@/shared/ui/TextButton'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { getTrainingProfile, type TrainingProfile, type TrainingProfileUpdate } from './planningApi'
import styles from './PlanningRequirementsForm.module.css'

export type PlanningProfileChange = {
  field: keyof TrainingProfileUpdate
  label: string
  before: string
  after: string
}
export type PlanningSubmission = {
  message: string
  changes: PlanningProfileChange[]
  update: TrainingProfileUpdate
}

type Props = {
  busy: boolean
  disabled: boolean
  submitDisabled: boolean
  onSubmit: (submission: PlanningSubmission) => void
  onDirtyChange: (dirty: boolean) => void
}

const stepIds = ['body', 'training', 'session'] as const

const blank = {
  gender: '',
  birthDate: '',
  height: '',
  weight: '',
  goal: '',
  customGoal: '',
  experience: '',
  duration: '',
  minutes: '',
  bodyPart: '',
  location: '',
  customLocation: '',
  limitations: '',
  limitationDetails: '',
  load: 'empty',
  knownWeights: '',
  notes: '',
}
type Values = typeof blank

const normalized = (value: string | null | undefined) => value?.trim() ?? ''

function ageFrom(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const today = new Date()
  let age = today.getFullYear() - year
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day))
    age--
  return age >= 0 ? age : undefined
}

export function PlanningRequirementsForm({
  busy,
  disabled,
  submitDisabled,
  onSubmit,
  onDirtyChange,
}: Props) {
  const { t } = useTranslation('training')
  const [values, setValues] = useState(blank)
  const [initial, setInitial] = useState(blank)
  const [profile, setProfile] = useState<TrainingProfile>()
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [profileError, setProfileError] = useState<ErrorDescription>()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const heading = useRef<HTMLHeadingElement>(null)
  const mounted = useRef(false)
  const last = stepIds.length - 1
  const stepHeadingId = useId()
  useErrorNotification('ai-training-profile', profileError)
  const fieldErrors = useFieldErrors([
    'gender',
    'birthDate',
    'heightCm',
    'weightKg',
    'goal',
    'customGoal',
    'experience',
    'duration',
    'minutes',
    'bodyPart',
    'location',
    'customLocation',
    'limitations',
    'limitationDetails',
    'load',
    'knownWeights',
    'notes',
  ])
  const set = (key: keyof Values) => (value: string) =>
    setValues((old) => ({ ...old, [key]: value }))
  const goals = useMemo<string[]>(
    () => [
      t(($) => $.ai.requirements.goals.muscle),
      t(($) => $.ai.requirements.goals.strength),
      t(($) => $.ai.requirements.goals.endurance),
      t(($) => $.ai.requirements.goals.fatLoss),
      t(($) => $.ai.requirements.goals.habit),
    ],
    [t],
  )
  const experiences = [
    { value: 'BEGINNER', label: t(($) => $.ai.requirements.experiences.beginner) },
    { value: 'SOME', label: t(($) => $.ai.requirements.experiences.some) },
    { value: 'REGULAR', label: t(($) => $.ai.requirements.experiences.regular) },
  ]
  const locations = useMemo(
    () => [
      { value: 'home', label: t(($) => $.ai.requirements.home) },
      { value: 'gym', label: t(($) => $.ai.requirements.gym) },
      { value: 'outdoor', label: t(($) => $.ai.requirements.outdoor) },
      { value: 'other', label: t(($) => $.ai.requirements.other) },
    ],
    [t],
  )
  const limitationOptions = [
    { value: 'none', label: t(($) => $.ai.requirements.noLimitations) },
    { value: 'some', label: t(($) => $.ai.requirements.hasLimitations) },
  ]
  const loadOptions = [
    { value: 'empty', label: t(($) => $.ai.requirements.emptyLoad) },
    { value: 'known', label: t(($) => $.ai.requirements.knownLoad) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const genderOptions = [
    { value: 'MALE', label: t(($) => $.ai.requirements.male) },
    { value: 'FEMALE', label: t(($) => $.ai.requirements.female) },
    { value: 'OTHER', label: t(($) => $.ai.requirements.other) },
  ]
  const stepTitles = [
    t(($) => $.ai.guide.steps.body),
    t(($) => $.ai.guide.steps.training),
    t(($) => $.ai.guide.steps.session),
  ]
  const stepHints = [
    t(($) => $.ai.guide.bodyHint),
    t(($) => $.ai.guide.trainingHint),
    t(($) => $.ai.guide.sessionHint),
  ]
  const dirty = (Object.keys(blank) as (keyof Values)[]).some((key) => values[key] !== initial[key])
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Saved profile prefills the form; fields the user already touched are kept.
  useEffect(() => {
    const controller = new AbortController()
    getTrainingProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setProfile(value)
        setLoadingProfile(false)
        const goal = value.trainingGoal?.trim() ?? ''
        const location = value.trainingLocation?.trim() ?? ''
        const limitations = value.trainingLimitations?.trim() ?? ''
        const preset = locations.find(
          (option) => option.value !== 'other' && option.label === location,
        )
        const filled: Partial<Values> = {
          gender: value.gender ?? '',
          birthDate: value.birthDate ?? '',
          height: value.heightCm?.toString() ?? '',
          weight: value.weightKg?.toString() ?? '',
        }
        if (goal) {
          if (goals.includes(goal)) filled.goal = goal
          else Object.assign(filled, { goal: 'other', customGoal: goal })
        }
        if (value.trainingExperience) filled.experience = value.trainingExperience
        if (location) {
          if (preset) filled.location = preset.value
          else Object.assign(filled, { location: 'other', customLocation: location })
        }
        if (limitations)
          Object.assign(filled, { limitations: 'some', limitationDetails: limitations })
        setInitial({ ...blank, ...filled })
        setValues((old) => {
          const next = { ...old }
          for (const key of Object.keys(filled) as (keyof Values)[])
            if (old[key] === blank[key]) next[key] = filled[key] ?? ''
          return next
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setLoadingProfile(false)
        setProfileError(describeError(error))
      })
    return () => controller.abort()
  }, [goals, locations])

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    heading.current?.focus({ preventScroll: true })
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.current
      ?.closest('section')
      ?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }, [step])

  function goTo(next: number) {
    if (next >= step || disabled) return
    fieldErrors.clear()
    setDirection(-1)
    setStep(next)
  }

  function back() {
    if (step === 0 || disabled) return
    fieldErrors.clear()
    setDirection(-1)
    setStep(step - 1)
  }

  function goNext(event: FormEvent<HTMLFormElement>) {
    if (disabled || loadingProfile) return
    fieldErrors.clear()
    if (!event.currentTarget.reportValidity()) return
    if (step < last) {
      setDirection(1)
      setStep(step + 1)
      return
    }
    onSubmit(submission())
  }

  function submission(): PlanningSubmission {
    const v = values
    const optionLabel = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const goal = v.goal === 'other' ? v.customGoal.trim() : v.goal
    const location =
      v.location === 'other' ? v.customLocation.trim() : optionLabel(locations, v.location)
    const limitation =
      v.limitations === 'some'
        ? v.limitationDetails.trim()
        : optionLabel(limitationOptions, v.limitations)
    const pending: string[] = []
    const english = getLocale() !== 'zh-CN'
    const separator = english ? ', ' : '、'
    const lines: string[] = [t(($) => $.ai.agentStart)]
    const section = (title: string, items: string[]) => {
      if (!items.length) return
      lines.push('', title, ...items)
    }
    const item = (label: string, value: string) => '- ' + label + (english ? ': ' : '：') + value

    const body: string[] = []
    const gender = optionLabel(genderOptions, v.gender)
    if (gender)
      body.push(
        item(
          t(($) => $.ai.requirements.gender),
          gender,
        ),
      )
    const age = ageFrom(v.birthDate)
    if (age !== undefined)
      body.push(
        item(
          t(($) => $.ai.requirements.age),
          t(($) => $.ai.requirements.ageValue, { count: age }),
        ),
      )
    if (v.height.trim())
      body.push(
        item(
          t(($) => $.ai.requirements.height),
          v.height.trim() + ' cm',
        ),
      )
    if (v.weight.trim())
      body.push(
        item(
          t(($) => $.ai.requirements.weight),
          v.weight.trim() + ' kg',
        ),
      )
    section(
      t(($) => $.ai.guide.steps.body),
      body,
    )

    const training: string[] = []
    if (goal)
      training.push(
        item(
          t(($) => $.ai.requirements.goal),
          goal,
        ),
      )
    if (v.experience)
      training.push(
        item(
          t(($) => $.ai.requirements.experience),
          optionLabel(experiences, v.experience),
        ),
      )
    if (location)
      training.push(
        item(
          t(($) => $.ai.requirements.location),
          location,
        ),
      )
    if (limitation)
      training.push(
        item(
          t(($) => $.ai.requirements.limitations),
          limitation,
        ),
      )
    section(
      t(($) => $.ai.guide.steps.training),
      training,
    )

    const session: string[] = []
    if (v.duration === 'unknown') pending.push(t(($) => $.ai.requirements.duration))
    else
      session.push(
        item(
          t(($) => $.ai.requirements.duration),
          t(($) => $.ai.requirements.minutesValue, {
            count: Number(v.duration === 'custom' ? v.minutes : v.duration),
          }),
        ),
      )
    if (v.bodyPart.trim())
      session.push(
        item(
          t(($) => $.ai.requirements.bodyPart),
          v.bodyPart.trim(),
        ),
      )
    if (v.load === 'unknown') pending.push(t(($) => $.ai.requirements.load))
    else if (v.load === 'known') {
      session.push(
        item(
          t(($) => $.ai.requirements.load),
          t(($) => $.ai.requirements.knownLoad),
        ),
      )
      session.push(
        item(
          t(($) => $.ai.requirements.knownWeights),
          v.knownWeights.trim(),
        ),
      )
    } else {
      session.push(
        item(
          t(($) => $.ai.requirements.load),
          t(($) => $.ai.requirements.emptyLoad),
        ),
      )
    }
    if (v.notes.trim())
      session.push(
        item(
          t(($) => $.ai.requirements.notes),
          v.notes.trim(),
        ),
      )
    section(
      t(($) => $.ai.guide.steps.session),
      session,
    )

    if (pending.length)
      lines.push(
        '',
        t(($) => $.ai.guide.pending, { fields: pending.join(separator) }),
      )
    else
      lines.push(
        '',
        t(($) => $.ai.guide.ready),
      )

    const changes: PlanningProfileChange[] = []
    const update: TrainingProfileUpdate = {}
    if (profile) {
      const unset = t(($) => $.ai.guide.unset)
      const savedGender = profile.gender ?? ''
      if (v.gender && v.gender !== savedGender) {
        update.gender = v.gender as NonNullable<TrainingProfile['gender']>
        changes.push({
          field: 'gender',
          label: t(($) => $.ai.requirements.gender),
          before: savedGender ? optionLabel(genderOptions, savedGender) : unset,
          after: optionLabel(genderOptions, v.gender),
        })
      }
      const savedBirthDate = profile.birthDate ?? ''
      if (v.birthDate && v.birthDate !== savedBirthDate) {
        update.birthDate = v.birthDate
        changes.push({
          field: 'birthDate',
          label: t(($) => $.ai.requirements.birthDate),
          before: savedBirthDate || unset,
          after: v.birthDate,
        })
      }
      const height = v.height.trim()
      if (height && Number(height) !== profile.heightCm) {
        update.heightCm = Number(height)
        changes.push({
          field: 'heightCm',
          label: t(($) => $.ai.requirements.height),
          before: profile.heightCm == null ? unset : profile.heightCm + ' cm',
          after: Number(height) + ' cm',
        })
      }
      const weight = v.weight.trim()
      if (weight && Number(weight) !== profile.weightKg) {
        update.weightKg = Number(weight)
        changes.push({
          field: 'weightKg',
          label: t(($) => $.ai.requirements.weight),
          before: profile.weightKg == null ? unset : profile.weightKg + ' kg',
          after: Number(weight) + ' kg',
        })
      }
      const savedGoal = normalized(profile.trainingGoal)
      if (goal && goal !== savedGoal) {
        update.trainingGoal = goal
        changes.push({
          field: 'trainingGoal',
          label: t(($) => $.ai.requirements.goal),
          before: savedGoal || unset,
          after: goal,
        })
      }
      const savedExperience = profile.trainingExperience ?? ''
      if (v.experience && v.experience !== savedExperience) {
        update.trainingExperience = v.experience as TrainingProfile['trainingExperience']
        changes.push({
          field: 'trainingExperience',
          label: t(($) => $.ai.requirements.experience),
          before: savedExperience ? optionLabel(experiences, savedExperience) : unset,
          after: optionLabel(experiences, v.experience),
        })
      }
      const savedLocation = normalized(profile.trainingLocation)
      if (location && location !== savedLocation) {
        update.trainingLocation = location
        changes.push({
          field: 'trainingLocation',
          label: t(($) => $.ai.requirements.location),
          before: savedLocation || unset,
          after: location,
        })
      }
      const savedLimitations = normalized(profile.trainingLimitations)
      if (v.limitations === 'some' && v.limitationDetails.trim()) {
        if (v.limitationDetails.trim() !== savedLimitations) {
          update.trainingLimitations = v.limitationDetails.trim()
          changes.push({
            field: 'trainingLimitations',
            label: t(($) => $.ai.requirements.limitations),
            before: savedLimitations || unset,
            after: v.limitationDetails.trim(),
          })
        }
      } else if (v.limitations === 'none' && savedLimitations) {
        update.trainingLimitations = null
        changes.push({
          field: 'trainingLimitations',
          label: t(($) => $.ai.requirements.limitations),
          before: savedLimitations,
          after: t(($) => $.ai.requirements.noLimitations),
        })
      }
    }

    return { message: lines.join('\n'), changes, update }
  }

  return (
    <form
      className={styles.form}
      onSubmit={goNext}
      aria-busy={busy || undefined}
      onInputCapture={fieldErrors.onInput}
      onInvalidCapture={fieldErrors.onInvalid}
    >
      <nav className={styles.steps} aria-label={t(($) => $.ai.guide.stepsLabel)}>
        <ol>
          {stepIds.map((id, index) => (
            <li key={id}>
              <button
                type="button"
                aria-current={index === step ? 'step' : undefined}
                disabled={index > step || disabled}
                onClick={() => goTo(index)}
              >
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <span>{stepTitles[index]}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className={styles.section} aria-labelledby={stepHeadingId}>
        <header className={styles.stepHeading}>
          <div>
            <h2 ref={heading} id={stepHeadingId} tabIndex={-1}>
              {stepTitles[step]}
            </h2>
            <p>{stepHints[step]}</p>
          </div>
          <span className={styles.stepCount} aria-hidden="true">
            {t(($) => $.ai.guide.stepLabel, { step: step + 1, total: stepIds.length })}
          </span>
        </header>
        {loadingProfile && (
          <p className={styles.status} role="status">
            {t(($) => $.ai.guide.profileLoading)}
          </p>
        )}
        <fieldset className={styles.fields} disabled={disabled}>
          <div key={step} className={styles.stepContent} data-direction={direction}>
            {step === 0 && (
              <div className={styles.grid}>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.gender)}>
                    <SearchSelect
                      required
                      value={values.gender}
                      selectedLabel={values.gender ? undefined : t(($) => $.ai.requirements.select)}
                      onChange={(event) => set('gender')(event.target.value)}
                      {...fieldErrors.props('gender')}
                    >
                      <option value="" disabled />
                      {genderOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="gender" error={fieldErrors.fields.gender} />
                </div>
                <div className={styles.field}>
                  <DatePicker
                    required
                    label={t(($) => $.ai.requirements.birthDate)}
                    value={values.birthDate}
                    max={new Date().toLocaleDateString('en-CA')}
                    onValueChange={(value) => {
                      set('birthDate')(value)
                      fieldErrors.clear('birthDate')
                    }}
                    {...fieldErrors.props('birthDate')}
                  />
                  <FieldFeedback name="birthDate" error={fieldErrors.fields.birthDate} />
                </div>
                <div className={styles.field}>
                  <NumberField
                    required
                    label={t(($) => $.ai.requirements.height)}
                    unit="cm"
                    min="1"
                    max="300"
                    step="1"
                    pickerDefaultValue={values.gender === 'FEMALE' ? 158 : 170}
                    value={values.height}
                    onValueChange={(value) => {
                      set('height')(value)
                      fieldErrors.clear('heightCm')
                    }}
                    {...fieldErrors.props('heightCm')}
                  />
                  <FieldFeedback name="heightCm" error={fieldErrors.fields.heightCm} />
                </div>
                <div className={styles.field}>
                  <NumberField
                    required
                    label={t(($) => $.ai.requirements.weight)}
                    unit="kg"
                    min="1"
                    max="1000"
                    step="0.1"
                    pickerDefaultValue={values.gender === 'FEMALE' ? 59 : 70}
                    value={values.weight}
                    onValueChange={(value) => {
                      set('weight')(value)
                      fieldErrors.clear('weightKg')
                    }}
                    {...fieldErrors.props('weightKg')}
                  />
                  <FieldFeedback name="weightKg" error={fieldErrors.fields.weightKg} />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className={styles.grid}>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.goal)}>
                    <SearchSelect
                      value={values.goal}
                      selectedLabel={
                        values.goal ? undefined : t(($) => $.ai.requirements.undecided)
                      }
                      onChange={(event) => set('goal')(event.target.value)}
                      {...fieldErrors.props('goal')}
                    >
                      <option value="">{t(($) => $.ai.requirements.undecided)}</option>
                      {goals.map((goal) => (
                        <option key={goal} value={goal}>
                          {goal}
                        </option>
                      ))}
                      <option value="other">{t(($) => $.ai.requirements.other)}</option>
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="goal" error={fieldErrors.fields.goal} />
                </div>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.experience)}>
                    <SearchSelect
                      value={values.experience}
                      selectedLabel={
                        values.experience ? undefined : t(($) => $.ai.requirements.undecided)
                      }
                      onChange={(event) => set('experience')(event.target.value)}
                      {...fieldErrors.props('experience')}
                    >
                      <option value="">{t(($) => $.ai.requirements.undecided)}</option>
                      {experiences.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="experience" error={fieldErrors.fields.experience} />
                </div>
                {values.goal === 'other' && (
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.customGoal)}>
                      <input
                        required
                        maxLength={200}
                        value={values.customGoal}
                        placeholder={t(($) => $.ai.requirements.goalHint)}
                        onChange={(event) => set('customGoal')(event.target.value)}
                        {...fieldErrors.props('customGoal')}
                      />
                    </FloatingField>
                    <FieldFeedback name="customGoal" error={fieldErrors.fields.customGoal} />
                  </div>
                )}
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.location)}>
                    <SearchSelect
                      value={values.location}
                      selectedLabel={
                        values.location ? undefined : t(($) => $.ai.requirements.undecided)
                      }
                      onChange={(event) => set('location')(event.target.value)}
                      {...fieldErrors.props('location')}
                    >
                      <option value="">{t(($) => $.ai.requirements.undecided)}</option>
                      {locations.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="location" error={fieldErrors.fields.location} />
                </div>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.limitations)}>
                    <SearchSelect
                      value={values.limitations}
                      selectedLabel={
                        values.limitations ? undefined : t(($) => $.ai.requirements.undecided)
                      }
                      onChange={(event) => set('limitations')(event.target.value)}
                      {...fieldErrors.props('limitations')}
                    >
                      <option value="">{t(($) => $.ai.requirements.undecided)}</option>
                      {limitationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="limitations" error={fieldErrors.fields.limitations} />
                </div>
                {values.location === 'other' && (
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.customLocation)}>
                      <input
                        required
                        maxLength={200}
                        value={values.customLocation}
                        placeholder={t(($) => $.ai.requirements.locationHint)}
                        onChange={(event) => set('customLocation')(event.target.value)}
                        {...fieldErrors.props('customLocation')}
                      />
                    </FloatingField>
                    <FieldFeedback
                      name="customLocation"
                      error={fieldErrors.fields.customLocation}
                    />
                  </div>
                )}
                {values.limitations === 'some' && (
                  <div className={styles.field + ' ' + styles.wide}>
                    <FloatingField label={t(($) => $.ai.requirements.limitationDetails)}>
                      <textarea
                        required
                        maxLength={500}
                        value={values.limitationDetails}
                        onChange={(event) => set('limitationDetails')(event.target.value)}
                        {...fieldErrors.props('limitationDetails')}
                      />
                    </FloatingField>
                    <FieldFeedback
                      name="limitationDetails"
                      error={fieldErrors.fields.limitationDetails}
                    />
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className={styles.grid}>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.duration)}>
                    <SearchSelect
                      required
                      value={values.duration}
                      selectedLabel={
                        values.duration ? undefined : t(($) => $.ai.requirements.select)
                      }
                      onChange={(event) => set('duration')(event.target.value)}
                      {...fieldErrors.props('duration')}
                    >
                      <option value="" disabled />
                      {[20, 30, 45, 60, 90].map((value) => (
                        <option key={value} value={value}>
                          {t(($) => $.ai.requirements.minutesValue, { count: value })}
                        </option>
                      ))}
                      <option value="custom">{t(($) => $.ai.requirements.customDuration)}</option>
                      <option value="unknown">{t(($) => $.ai.requirements.unknown)}</option>
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="duration" error={fieldErrors.fields.duration} />
                </div>
                {values.duration === 'custom' && (
                  <div className={styles.field}>
                    <NumberField
                      required
                      label={t(($) => $.ai.requirements.customDuration)}
                      unit={t(($) => $.ai.requirements.minutes)}
                      min="1"
                      max="360"
                      step="1"
                      value={values.minutes}
                      onValueChange={(value) => {
                        set('minutes')(value)
                        fieldErrors.clear('minutes')
                      }}
                      {...fieldErrors.props('minutes')}
                    />
                    <FieldFeedback name="minutes" error={fieldErrors.fields.minutes} />
                  </div>
                )}
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.bodyPart)}>
                    <input
                      maxLength={200}
                      value={values.bodyPart}
                      placeholder={t(($) => $.ai.requirements.bodyPartHint)}
                      onChange={(event) => set('bodyPart')(event.target.value)}
                      {...fieldErrors.props('bodyPart')}
                    />
                  </FloatingField>
                  <FieldFeedback name="bodyPart" error={fieldErrors.fields.bodyPart} />
                </div>
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.load)}>
                    <SearchSelect
                      required
                      value={values.load}
                      onChange={(event) => set('load')(event.target.value)}
                      {...fieldErrors.props('load')}
                    >
                      {loadOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                  <FieldFeedback name="load" error={fieldErrors.fields.load} />
                </div>
                {values.load === 'known' && (
                  <div className={styles.field + ' ' + styles.wide}>
                    <FloatingField label={t(($) => $.ai.requirements.knownWeights)}>
                      <textarea
                        required
                        maxLength={500}
                        value={values.knownWeights}
                        placeholder={t(($) => $.ai.requirements.knownWeightsHint)}
                        onChange={(event) => set('knownWeights')(event.target.value)}
                        {...fieldErrors.props('knownWeights')}
                      />
                    </FloatingField>
                    <FieldFeedback name="knownWeights" error={fieldErrors.fields.knownWeights} />
                  </div>
                )}
                <div className={styles.field + ' ' + styles.wide}>
                  <FloatingField label={t(($) => $.ai.requirements.notes)}>
                    <textarea
                      maxLength={500}
                      value={values.notes}
                      placeholder={t(($) => $.ai.requirements.notesHint)}
                      onChange={(event) => set('notes')(event.target.value)}
                      {...fieldErrors.props('notes')}
                    />
                  </FloatingField>
                  <FieldFeedback name="notes" error={fieldErrors.fields.notes} />
                </div>
              </div>
            )}
          </div>
        </fieldset>

        <div className={styles.actions}>
          {step > 0 && (
            <TextButton type="button" disabled={disabled || busy} onClick={back}>
              {t(($) => $.ai.guide.previous)}
            </TextButton>
          )}
          <LoadingButton
            busy={busy && step === last}
            busyLabel={t(($) => $.ai.guide.sending)}
            disabled={submitDisabled || loadingProfile}
          >
            {step === last ? t(($) => $.ai.guide.send) : t(($) => $.ai.guide.next)}
          </LoadingButton>
        </div>
      </section>
    </form>
  )
}
