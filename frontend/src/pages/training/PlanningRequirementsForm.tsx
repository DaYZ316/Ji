import { type FormEvent, useEffect, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { NumberField } from '@/shared/ui/NumberField'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButtonLink } from '@/shared/ui/TextButton'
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

const blank = {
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
  load: '',
  knownWeights: '',
  notes: '',
}
type Values = typeof blank

const normalized = (value: string | null | undefined) => value?.trim() ?? ''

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
  useErrorNotification('ai-training-profile', profileError)
  const profileTitle = useId()
  const sessionTitle = useId()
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
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const locations = useMemo(
    () => [
      { value: 'home', label: t(($) => $.ai.requirements.home) },
      { value: 'gym', label: t(($) => $.ai.requirements.gym) },
      { value: 'outdoor', label: t(($) => $.ai.requirements.outdoor) },
      { value: 'other', label: t(($) => $.ai.requirements.other) },
      { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
    ],
    [t],
  )
  const limitationOptions = [
    { value: 'none', label: t(($) => $.ai.requirements.noLimitations) },
    { value: 'some', label: t(($) => $.ai.requirements.hasLimitations) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const loadOptions = [
    { value: 'empty', label: t(($) => $.ai.requirements.emptyLoad) },
    { value: 'known', label: t(($) => $.ai.requirements.knownLoad) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const dirty = (Object.keys(blank) as (keyof Values)[]).some((key) => values[key] !== initial[key])
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Saved training profile prefills the form; fields the user already touched are kept.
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
          (option) =>
            option.value !== 'other' && option.value !== 'unknown' && option.label === location,
        )
        const filled: Partial<Values> = {}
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    const optionLabel = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const v = values
    const goal = v.goal === 'other' ? v.customGoal.trim() : v.goal
    const location =
      v.location === 'other' ? v.customLocation.trim() : optionLabel(locations, v.location)
    const limitation =
      v.limitations === 'some'
        ? v.limitationDetails.trim()
        : optionLabel(limitationOptions, v.limitations)
    const time =
      v.duration === 'custom'
        ? t(($) => $.ai.requirements.minutesValue, { count: Number(v.minutes) })
        : v.duration === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : t(($) => $.ai.requirements.minutesValue, { count: Number(v.duration) })
    const lines: string[] = [t(($) => $.ai.agentStart)]
    if (goal) lines.push(t(($) => $.ai.requirements.goal) + '：' + goal)
    if (v.experience)
      lines.push(
        t(($) => $.ai.requirements.experience) + '：' + optionLabel(experiences, v.experience),
      )
    lines.push(
      t(($) => $.ai.requirements.duration) + '：' + time,
      t(($) => $.ai.requirements.load) +
        '：' +
        (v.load === 'known' ? v.knownWeights.trim() : optionLabel(loadOptions, v.load)),
    )
    if (location) lines.push(t(($) => $.ai.requirements.location) + '：' + location)
    if (limitation) lines.push(t(($) => $.ai.requirements.limitations) + '：' + limitation)
    if (v.bodyPart.trim())
      lines.push(t(($) => $.ai.requirements.bodyPart) + '：' + v.bodyPart.trim())
    if (v.notes.trim()) lines.push(t(($) => $.ai.requirements.notes) + '：' + v.notes.trim())

    const changes: PlanningProfileChange[] = []
    const update: TrainingProfileUpdate = {}
    if (profile) {
      const unset = t(($) => $.ai.guide.unset)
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
      if (v.experience && v.experience !== 'unknown' && v.experience !== savedExperience) {
        update.trainingExperience = v.experience as TrainingProfile['trainingExperience']
        changes.push({
          field: 'trainingExperience',
          label: t(($) => $.ai.requirements.experience),
          before: savedExperience ? optionLabel(experiences, savedExperience) : unset,
          after: optionLabel(experiences, v.experience),
        })
      }
      const savedLocation = normalized(profile.trainingLocation)
      const nextLocation =
        v.location === 'other'
          ? v.customLocation.trim()
          : v.location && v.location !== 'unknown'
            ? optionLabel(locations, v.location)
            : ''
      if (nextLocation && nextLocation !== savedLocation) {
        update.trainingLocation = nextLocation
        changes.push({
          field: 'trainingLocation',
          label: t(($) => $.ai.requirements.usualLocation),
          before: savedLocation || unset,
          after: nextLocation,
        })
      }
      const savedLimitations = normalized(profile.trainingLimitations)
      if (v.limitations === 'some' && v.limitationDetails.trim()) {
        if (v.limitationDetails.trim() !== savedLimitations) {
          update.trainingLimitations = v.limitationDetails.trim()
          changes.push({
            field: 'trainingLimitations',
            label: t(($) => $.ai.requirements.longTermLimitations),
            before: savedLimitations || unset,
            after: v.limitationDetails.trim(),
          })
        }
      } else if (v.limitations === 'none' && savedLimitations) {
        update.trainingLimitations = null
        changes.push({
          field: 'trainingLimitations',
          label: t(($) => $.ai.requirements.longTermLimitations),
          before: savedLimitations,
          after: t(($) => $.ai.requirements.noLimitations),
        })
      }
    }

    onSubmit({ message: lines.join('\n'), changes, update })
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy || undefined}>
      <section className={styles.section} aria-labelledby={profileTitle}>
        <header className={styles.sectionHeading}>
          <div>
            <h2 id={profileTitle}>{t(($) => $.ai.guide.profileTitle)}</h2>
            <p>{t(($) => $.ai.guide.profileHint)}</p>
          </div>
          <TextButtonLink to="/profile">
            {t(($) => $.ai.requirements.profileLink)}
            <ArrowIcon direction="up-right" />
          </TextButtonLink>
        </header>
        {loadingProfile && (
          <p className={styles.status} role="status">
            {t(($) => $.ai.guide.profileLoading)}
          </p>
        )}
        <fieldset className={styles.fields} disabled={disabled}>
          <div className={styles.grid}>
            <FloatingField label={t(($) => $.ai.requirements.goal)}>
              <SearchSelect
                value={values.goal}
                onChange={(event) => set('goal')(event.target.value)}
              >
                <option value="">{t(($) => $.ai.requirements.askAi)}</option>
                {goals.map((goal) => (
                  <option key={goal} value={goal}>
                    {goal}
                  </option>
                ))}
                <option value="other">{t(($) => $.ai.requirements.other)}</option>
              </SearchSelect>
            </FloatingField>
            <FloatingField label={t(($) => $.ai.requirements.experience)}>
              <SearchSelect
                value={values.experience}
                onChange={(event) => set('experience')(event.target.value)}
              >
                <option value="">{t(($) => $.ai.requirements.askAi)}</option>
                {experiences.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SearchSelect>
            </FloatingField>
            {values.goal === 'other' && (
              <FloatingField label={t(($) => $.ai.requirements.customGoal)}>
                <input
                  required
                  maxLength={200}
                  value={values.customGoal}
                  onChange={(event) => set('customGoal')(event.target.value)}
                  placeholder={t(($) => $.ai.requirements.goalHint)}
                />
              </FloatingField>
            )}
          </div>
          <div className={styles.grid}>
            <FloatingField label={t(($) => $.ai.requirements.location)}>
              <SearchSelect
                value={values.location}
                onChange={(event) => set('location')(event.target.value)}
              >
                <option value="">{t(($) => $.ai.requirements.askAi)}</option>
                {locations.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SearchSelect>
            </FloatingField>
            <FloatingField label={t(($) => $.ai.requirements.limitations)}>
              <SearchSelect
                value={values.limitations}
                onChange={(event) => set('limitations')(event.target.value)}
              >
                <option value="">{t(($) => $.ai.requirements.askAi)}</option>
                {limitationOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SearchSelect>
            </FloatingField>
            {values.location === 'other' && (
              <FloatingField label={t(($) => $.ai.requirements.customLocation)}>
                <input
                  required
                  maxLength={200}
                  value={values.customLocation}
                  onChange={(event) => set('customLocation')(event.target.value)}
                  placeholder={t(($) => $.ai.requirements.locationHint)}
                />
              </FloatingField>
            )}
          </div>
          {values.limitations === 'some' && (
            <FloatingField
              className={styles.wide}
              label={t(($) => $.ai.requirements.limitationDetails)}
            >
              <textarea
                required
                maxLength={500}
                value={values.limitationDetails}
                onChange={(event) => set('limitationDetails')(event.target.value)}
              />
            </FloatingField>
          )}
        </fieldset>
      </section>

      <section className={styles.section} aria-labelledby={sessionTitle}>
        <header className={styles.sectionHeading}>
          <div>
            <h2 id={sessionTitle}>{t(($) => $.ai.guide.sessionTitle)}</h2>
            <p>{t(($) => $.ai.guide.sessionHint)}</p>
          </div>
        </header>
        <fieldset className={styles.fields} disabled={disabled}>
          <div className={styles.grid}>
            <FloatingField label={t(($) => $.ai.requirements.duration)}>
              <SearchSelect
                required
                value={values.duration}
                onChange={(event) => set('duration')(event.target.value)}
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
            {values.duration === 'custom' && (
              <NumberField
                label={t(($) => $.ai.requirements.customDuration)}
                unit={t(($) => $.ai.requirements.minutes)}
                value={values.minutes}
                min={1}
                max={360}
                step={1}
                required
                onValueChange={set('minutes')}
              />
            )}
            <FloatingField label={t(($) => $.ai.requirements.bodyPart)}>
              <input
                maxLength={200}
                value={values.bodyPart}
                onChange={(event) => set('bodyPart')(event.target.value)}
                placeholder={t(($) => $.ai.requirements.bodyPartHint)}
              />
            </FloatingField>
          </div>
          <div className={styles.grid}>
            <FloatingField label={t(($) => $.ai.requirements.load)}>
              <SearchSelect
                required
                value={values.load}
                onChange={(event) => set('load')(event.target.value)}
              >
                <option value="" disabled />
                {loadOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SearchSelect>
            </FloatingField>
            {values.load === 'known' && (
              <FloatingField label={t(($) => $.ai.requirements.knownWeights)}>
                <textarea
                  required
                  maxLength={500}
                  value={values.knownWeights}
                  onChange={(event) => set('knownWeights')(event.target.value)}
                  placeholder={t(($) => $.ai.requirements.knownWeightsHint)}
                />
              </FloatingField>
            )}
          </div>
          <FloatingField className={styles.wide} label={t(($) => $.ai.requirements.notes)}>
            <textarea
              maxLength={500}
              value={values.notes}
              onChange={(event) => set('notes')(event.target.value)}
              placeholder={t(($) => $.ai.requirements.notesHint)}
            />
          </FloatingField>
        </fieldset>
      </section>

      <div className={styles.actions}>
        <LoadingButton
          busy={busy}
          busyLabel={t(($) => $.ai.guide.sending)}
          disabled={submitDisabled || loadingProfile}
        >
          {t(($) => $.ai.guide.send)}
        </LoadingButton>
      </div>
    </form>
  )
}
