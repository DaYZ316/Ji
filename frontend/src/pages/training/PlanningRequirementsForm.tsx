import {type FormEvent, useEffect, useId, useMemo, useState} from 'react'
import {Link} from 'react-router'
import {useTranslation} from 'react-i18next'
import {describeError} from '@/shared/api/client'
import type {ErrorDescription} from '@/shared/api/errors'
import {FloatingField} from '@/shared/ui/FloatingField'
import {NumberField} from '@/shared/ui/NumberField'
import {SearchSelect} from '@/shared/ui/SearchSelect'
import {LoadingButton} from '@/shared/ui/LoadingButton'
import {useErrorNotification} from '@/shared/ui/toast/useErrorNotification'
import {getTrainingProfile} from './planningApi'
import styles from './PlanningRequirementsForm.module.css'

type Props = {
  busy: boolean
  disabled: boolean
  submitDisabled: boolean
  onSubmit: (requirements: string) => Promise<boolean | undefined>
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

export function PlanningRequirementsForm({
                                           busy,
                                           disabled,
                                           submitDisabled,
                                           onSubmit,
                                           onDirtyChange,
                                         }: Props) {
  const {t} = useTranslation('training')
  const [values, setValues] = useState(blank)
  const [initial, setInitial] = useState(blank)
  const [profileError, setProfileError] = useState<ErrorDescription>()
  useErrorNotification('ai-training-profile', profileError)
  const title = useId()
  const set = (key: keyof Values) => (value: string) =>
    setValues((old) => ({...old, [key]: value}))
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
    {value: 'BEGINNER', label: t(($) => $.ai.requirements.experiences.beginner)},
    {value: 'SOME', label: t(($) => $.ai.requirements.experiences.some)},
    {value: 'REGULAR', label: t(($) => $.ai.requirements.experiences.regular)},
    {value: 'unknown', label: t(($) => $.ai.requirements.unknown)},
  ]
  const locations = useMemo(
    () => [
      {value: 'home', label: t(($) => $.ai.requirements.home)},
      {value: 'gym', label: t(($) => $.ai.requirements.gym)},
      {value: 'outdoor', label: t(($) => $.ai.requirements.outdoor)},
      {value: 'other', label: t(($) => $.ai.requirements.other)},
      {value: 'unknown', label: t(($) => $.ai.requirements.unknown)},
    ],
    [t],
  )
  const limitationOptions = [
    {value: 'none', label: t(($) => $.ai.requirements.noLimitations)},
    {value: 'some', label: t(($) => $.ai.requirements.hasLimitations)},
    {value: 'unknown', label: t(($) => $.ai.requirements.unknown)},
  ]
  const loadOptions = [
    {value: 'empty', label: t(($) => $.ai.requirements.emptyLoad)},
    {value: 'known', label: t(($) => $.ai.requirements.knownLoad)},
    {value: 'unknown', label: t(($) => $.ai.requirements.unknown)},
  ]
  const dirty = (Object.keys(blank) as (keyof Values)[]).some((key) => values[key] !== initial[key])
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Saved training profile prefills the form; fields the user already touched are kept.
  useEffect(() => {
    const controller = new AbortController()
    getTrainingProfile(controller.signal)
      .then((profile) => {
        if (controller.signal.aborted) return
        const goal = profile.trainingGoal?.trim() ?? ''
        const location = profile.trainingLocation?.trim() ?? ''
        const limitations = profile.trainingLimitations?.trim() ?? ''
        const preset = locations.find((option) => option.label === location)
        const filled: Partial<Values> = {}
        if (goal) {
          if (goals.includes(goal)) filled.goal = goal
          else Object.assign(filled, {goal: 'other', customGoal: goal})
        }
        if (profile.trainingExperience) filled.experience = profile.trainingExperience
        if (location) {
          if (preset) filled.location = preset.value
          else Object.assign(filled, {location: 'other', customLocation: location})
        }
        if (limitations)
          Object.assign(filled, {limitations: 'some', limitationDetails: limitations})
        setInitial({...blank, ...filled})
        setValues((old) => {
          const next = {...old}
          for (const key of Object.keys(filled) as (keyof Values)[])
            if (old[key] === blank[key]) next[key] = filled[key] ?? ''
          return next
        })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setProfileError(describeError(error))
      })
    return () => controller.abort()
  }, [goals, locations])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    const label = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const v = values
    const time =
      v.duration === 'custom'
        ? t(($) => $.ai.requirements.minutesValue, {count: Number(v.minutes)})
        : v.duration === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : t(($) => $.ai.requirements.minutesValue, {count: Number(v.duration)})
    const lines: string[] = []
    if (v.goal)
      lines.push(
        t(($) => $.ai.requirements.goal) +
        '：' +
        (v.goal === 'other' ? v.customGoal.trim() : v.goal),
      )
    if (v.experience)
      lines.push(t(($) => $.ai.requirements.experience) + '：' + label(experiences, v.experience))
    lines.push(
      t(($) => $.ai.requirements.duration) + '：' + time,
      t(($) => $.ai.requirements.load) +
      '：' +
      (v.load === 'known' ? v.knownWeights.trim() : label(loadOptions, v.load)),
    )
    if (v.location)
      lines.push(
        t(($) => $.ai.requirements.location) +
        '：' +
        (v.location === 'other' ? v.customLocation.trim() : label(locations, v.location)),
      )
    if (v.limitations)
      lines.push(
        t(($) => $.ai.requirements.limitations) +
        '：' +
        (v.limitations === 'some'
          ? v.limitationDetails.trim()
          : label(limitationOptions, v.limitations)),
      )
    if (v.bodyPart.trim())
      lines.push(t(($) => $.ai.requirements.bodyPart) + '：' + v.bodyPart.trim())
    if (v.notes.trim()) lines.push(t(($) => $.ai.requirements.notes) + '：' + v.notes.trim())
    void onSubmit(lines.join('\n'))
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-labelledby={title}>
      <div>
        <h2 id={title}>{t(($) => $.ai.requirements.title)}</h2>
        <p className={styles.hint}>{t(($) => $.ai.requirements.hint)}</p>
        <Link to="/profile">{t(($) => $.ai.requirements.profileLink)}</Link>
      </div>
      <fieldset className={styles.fields} disabled={disabled}>
        <div className={styles.grid}>
          <FloatingField label={t(($) => $.ai.requirements.goal)}>
            <SearchSelect value={values.goal} onChange={(event) => set('goal')(event.target.value)}>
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
          <FloatingField label={t(($) => $.ai.requirements.duration)}>
            <SearchSelect
              required
              value={values.duration}
              onChange={(event) => set('duration')(event.target.value)}
            >
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {[20, 30, 45, 60, 90].map((value) => (
                <option key={value} value={value}>
                  {t(($) => $.ai.requirements.minutesValue, {count: value})}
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
        <div className={styles.grid}>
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
          <FloatingField label={t(($) => $.ai.requirements.load)}>
            <SearchSelect
              required
              value={values.load}
              onChange={(event) => set('load')(event.target.value)}
            >
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {loadOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SearchSelect>
          </FloatingField>
          {values.limitations === 'some' && (
            <FloatingField label={t(($) => $.ai.requirements.limitationDetails)}>
              <textarea
                required
                maxLength={500}
                value={values.limitationDetails}
                onChange={(event) => set('limitationDetails')(event.target.value)}
              />
            </FloatingField>
          )}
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
        <FloatingField label={t(($) => $.ai.requirements.notes)}>
          <textarea
            maxLength={500}
            value={values.notes}
            onChange={(event) => set('notes')(event.target.value)}
            placeholder={t(($) => $.ai.requirements.notesHint)}
          />
        </FloatingField>
      </fieldset>
      <div className={styles.actions}>
        <LoadingButton busy={busy} busyLabel={t(($) => $.ai.thinking)} disabled={submitDisabled}>
          {t(($) => $.ai.requirements.start)}
        </LoadingButton>
      </div>
    </form>
  )
}
