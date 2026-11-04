import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FloatingField } from '@/shared/ui/FloatingField'
import { NumberField } from '@/shared/ui/NumberField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import styles from './PlanningRequirementsForm.module.css'

type Props = {
  busy: boolean
  disabled: boolean
  submitDisabled: boolean
  onSubmit: (requirements: string) => Promise<boolean | undefined>
  onDirtyChange: (dirty: boolean) => void
}

export function PlanningRequirementsForm({
  busy,
  disabled,
  submitDisabled,
  onSubmit,
  onDirtyChange,
}: Props) {
  const { t } = useTranslation('training')
  const [goal, setGoal] = useState('')
  const [customGoal, setCustomGoal] = useState('')
  const [experience, setExperience] = useState('')
  const [duration, setDuration] = useState('')
  const [minutes, setMinutes] = useState('')
  const [bodyPart, setBodyPart] = useState('')
  const [equipment, setEquipment] = useState<string[]>([])
  const [otherEquipment, setOtherEquipment] = useState('')
  const [limitations, setLimitations] = useState('')
  const [limitationDetails, setLimitationDetails] = useState('')
  const [load, setLoad] = useState('')
  const [knownWeights, setKnownWeights] = useState('')
  const [notes, setNotes] = useState('')
  const firstEquipment = useRef<HTMLInputElement>(null)
  const title = useId()
  const goals = [
    { value: 'muscle', label: t(($) => $.ai.requirements.goals.muscle) },
    { value: 'strength', label: t(($) => $.ai.requirements.goals.strength) },
    { value: 'endurance', label: t(($) => $.ai.requirements.goals.endurance) },
    { value: 'fatLoss', label: t(($) => $.ai.requirements.goals.fatLoss) },
    { value: 'habit', label: t(($) => $.ai.requirements.goals.habit) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknownGoal) },
    { value: 'other', label: t(($) => $.ai.requirements.other) },
  ]
  const experiences = [
    { value: 'beginner', label: t(($) => $.ai.requirements.experiences.beginner) },
    { value: 'some', label: t(($) => $.ai.requirements.experiences.some) },
    { value: 'regular', label: t(($) => $.ai.requirements.experiences.regular) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const devices = [
    { value: 'bodyweight', label: t(($) => $.ai.requirements.devices.bodyweight) },
    { value: 'dumbbell', label: t(($) => $.ai.requirements.devices.dumbbell) },
    { value: 'barbell', label: t(($) => $.ai.requirements.devices.barbell) },
    { value: 'bench', label: t(($) => $.ai.requirements.devices.bench) },
    { value: 'machine', label: t(($) => $.ai.requirements.devices.machine) },
    { value: 'cable', label: t(($) => $.ai.requirements.devices.cable) },
    { value: 'band', label: t(($) => $.ai.requirements.devices.band) },
    { value: 'kettlebell', label: t(($) => $.ai.requirements.devices.kettlebell) },
    { value: 'pullUpBar', label: t(($) => $.ai.requirements.devices.pullUpBar) },
    { value: 'other', label: t(($) => $.ai.requirements.other) },
    { value: 'gym', label: t(($) => $.ai.requirements.fullGym) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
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
  const dirty = !!(
    goal ||
    customGoal ||
    experience ||
    duration ||
    minutes ||
    bodyPart ||
    equipment.length ||
    otherEquipment ||
    limitations ||
    limitationDetails ||
    load ||
    knownWeights ||
    notes
  )
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  function chooseEquipment(value: string, checked: boolean) {
    firstEquipment.current?.setCustomValidity('')
    setEquipment((old) => {
      if (!checked) return old.filter((item) => item !== value)
      if (value === 'gym' || value === 'unknown') return [value]
      return [...old.filter((item) => item !== 'gym' && item !== 'unknown'), value]
    })
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    firstEquipment.current?.setCustomValidity(
      equipment.length ? '' : t(($) => $.ai.requirements.chooseEquipment),
    )
    if (!event.currentTarget.reportValidity()) return
    const label = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const selectedEquipment = equipment
      .map((value) => (value === 'other' ? otherEquipment.trim() : label(devices, value)))
      .join('、')
    const time =
      duration === 'custom'
        ? t(($) => $.ai.requirements.minutesValue, { count: Number(minutes) })
        : duration === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : t(($) => $.ai.requirements.minutesValue, { count: Number(duration) })
    const lines = [
      t(($) => $.ai.requirements.goal) +
        '：' +
        (goal === 'other' ? customGoal.trim() : label(goals, goal)),
      t(($) => $.ai.requirements.experience) + '：' + label(experiences, experience),
      t(($) => $.ai.requirements.duration) + '：' + time,
      t(($) => $.ai.requirements.equipment) + '：' + selectedEquipment,
      t(($) => $.ai.requirements.limitations) +
        '：' +
        (limitations === 'some' ? limitationDetails.trim() : label(limitationOptions, limitations)),
      t(($) => $.ai.requirements.load) +
        '：' +
        (load === 'known' ? knownWeights.trim() : label(loadOptions, load)),
    ]
    if (bodyPart.trim()) lines.push(t(($) => $.ai.requirements.bodyPart) + '：' + bodyPart.trim())
    if (notes.trim()) lines.push(t(($) => $.ai.requirements.notes) + '：' + notes.trim())
    void onSubmit(lines.join('\n'))
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-labelledby={title}>
      <div>
        <h2 id={title}>{t(($) => $.ai.requirements.title)}</h2>
        <p className={styles.hint}>{t(($) => $.ai.requirements.hint)}</p>
      </div>
      <fieldset className={styles.fields} disabled={disabled}>
        <div className={styles.grid}>
          <FloatingField label={t(($) => $.ai.requirements.goal)}>
            <select required value={goal} onChange={(event) => setGoal(event.target.value)}>
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {goals.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FloatingField>
          <FloatingField label={t(($) => $.ai.requirements.experience)}>
            <select
              required
              value={experience}
              onChange={(event) => setExperience(event.target.value)}
            >
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {experiences.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FloatingField>
          {goal === 'other' && (
            <FloatingField label={t(($) => $.ai.requirements.customGoal)}>
              <input
                required
                maxLength={200}
                value={customGoal}
                onChange={(event) => setCustomGoal(event.target.value)}
              />
            </FloatingField>
          )}
          <FloatingField label={t(($) => $.ai.requirements.duration)}>
            <select required value={duration} onChange={(event) => setDuration(event.target.value)}>
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {[20, 30, 45, 60, 90].map((value) => (
                <option key={value} value={value}>
                  {t(($) => $.ai.requirements.minutesValue, { count: value })}
                </option>
              ))}
              <option value="custom">{t(($) => $.ai.requirements.customDuration)}</option>
              <option value="unknown">{t(($) => $.ai.requirements.unknown)}</option>
            </select>
          </FloatingField>
          {duration === 'custom' && (
            <NumberField
              label={t(($) => $.ai.requirements.customDuration)}
              unit={t(($) => $.ai.requirements.minutes)}
              value={minutes}
              min={1}
              max={360}
              step={1}
              required
              onValueChange={setMinutes}
            />
          )}
          <FloatingField label={t(($) => $.ai.requirements.bodyPart)}>
            <input
              maxLength={200}
              value={bodyPart}
              onChange={(event) => setBodyPart(event.target.value)}
              placeholder={t(($) => $.ai.requirements.bodyPartHint)}
            />
          </FloatingField>
        </div>
        <fieldset className={styles.equipment}>
          <legend>{t(($) => $.ai.requirements.equipmentLegend)}</legend>
          <div className={styles.choices}>
            {devices.map((option, index) => (
              <label key={option.value} className={styles.choice}>
                <input
                  ref={index === 0 ? firstEquipment : undefined}
                  type="checkbox"
                  checked={equipment.includes(option.value)}
                  onChange={(event) => chooseEquipment(option.value, event.target.checked)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
          {equipment.includes('other') && (
            <FloatingField label={t(($) => $.ai.requirements.otherEquipment)}>
              <input
                required
                maxLength={200}
                value={otherEquipment}
                onChange={(event) => setOtherEquipment(event.target.value)}
              />
            </FloatingField>
          )}
        </fieldset>
        <div className={styles.grid}>
          <FloatingField label={t(($) => $.ai.requirements.limitations)}>
            <select
              required
              value={limitations}
              onChange={(event) => setLimitations(event.target.value)}
            >
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {limitationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FloatingField>
          <FloatingField label={t(($) => $.ai.requirements.load)}>
            <select required value={load} onChange={(event) => setLoad(event.target.value)}>
              <option value="" disabled>
                {t(($) => $.ai.requirements.select)}
              </option>
              {loadOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FloatingField>
          {limitations === 'some' && (
            <FloatingField label={t(($) => $.ai.requirements.limitationDetails)}>
              <textarea
                required
                maxLength={500}
                value={limitationDetails}
                onChange={(event) => setLimitationDetails(event.target.value)}
              />
            </FloatingField>
          )}
          {load === 'known' && (
            <FloatingField label={t(($) => $.ai.requirements.knownWeights)}>
              <textarea
                required
                maxLength={500}
                value={knownWeights}
                onChange={(event) => setKnownWeights(event.target.value)}
                placeholder={t(($) => $.ai.requirements.knownWeightsHint)}
              />
            </FloatingField>
          )}
        </div>
        <FloatingField label={t(($) => $.ai.requirements.notes)}>
          <textarea
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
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
