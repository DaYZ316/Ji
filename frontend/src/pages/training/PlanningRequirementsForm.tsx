import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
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
  const [duration, setDuration] = useState('')
  const [minutes, setMinutes] = useState('')
  const [bodyPart, setBodyPart] = useState('')
  const [location, setLocation] = useState('')
  const [customLocation, setCustomLocation] = useState('')
  const [limitations, setLimitations] = useState('profile')
  const [limitationDetails, setLimitationDetails] = useState('')
  const [load, setLoad] = useState('')
  const [knownWeights, setKnownWeights] = useState('')
  const [notes, setNotes] = useState('')
  const title = useId()
  const locations = [
    { value: 'home', label: t(($) => $.ai.requirements.home) },
    { value: 'gym', label: t(($) => $.ai.requirements.gym) },
    { value: 'outdoor', label: t(($) => $.ai.requirements.outdoor) },
    { value: 'other', label: t(($) => $.ai.requirements.other) },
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
    duration ||
    minutes ||
    bodyPart ||
    location ||
    customLocation ||
    limitations !== 'profile' ||
    limitationDetails ||
    load ||
    knownWeights ||
    notes
  )
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    const label = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const time =
      duration === 'custom'
        ? t(($) => $.ai.requirements.minutesValue, { count: Number(minutes) })
        : duration === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : t(($) => $.ai.requirements.minutesValue, { count: Number(duration) })
    const lines = [
      t(($) => $.ai.requirements.duration) + '：' + time,
      t(($) => $.ai.requirements.load) +
        '：' +
        (load === 'known' ? knownWeights.trim() : label(loadOptions, load)),
    ]
    if (location)
      lines.push(
        t(($) => $.ai.requirements.location) +
          '：' +
          (location === 'other' ? customLocation.trim() : label(locations, location)),
      )
    if (limitations !== 'profile')
      lines.push(
        t(($) => $.ai.requirements.limitations) +
          '：' +
          (limitations === 'some'
            ? limitationDetails.trim()
            : label(limitationOptions, limitations)),
      )
    if (bodyPart.trim()) lines.push(t(($) => $.ai.requirements.bodyPart) + '：' + bodyPart.trim())
    if (notes.trim()) lines.push(t(($) => $.ai.requirements.notes) + '：' + notes.trim())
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
          <FloatingField label={t(($) => $.ai.requirements.location)}>
            <select value={location} onChange={(event) => setLocation(event.target.value)}>
              <option value="">{t(($) => $.ai.requirements.useProfile)}</option>
              {locations.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FloatingField>
          {location === 'other' && (
            <FloatingField label={t(($) => $.ai.requirements.customLocation)}>
              <input
                required
                maxLength={200}
                value={customLocation}
                onChange={(event) => setCustomLocation(event.target.value)}
              />
            </FloatingField>
          )}
        </div>
        <div className={styles.grid}>
          <FloatingField label={t(($) => $.ai.requirements.limitations)}>
            <select
              required
              value={limitations}
              onChange={(event) => setLimitations(event.target.value)}
            >
              <option value="profile">{t(($) => $.ai.requirements.useProfileLimitations)}</option>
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
