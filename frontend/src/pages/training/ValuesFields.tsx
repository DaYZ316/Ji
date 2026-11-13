import {useTranslation} from 'react-i18next'
import {NumberField} from '@/shared/ui/NumberField'
import type {RecordType} from '@/shared/exercises/catalog'
import type {Values} from './api'
import {valueFieldLimits, valueFields} from './values'
import styles from './Training.module.css'

export function ValuesFields({
                               type,
                               value,
                               onChange,
                               required = false,
                               disabled = false,
                               className,
                             }: {
  type: RecordType
  value: Values
  onChange: (value: Values) => void
  required?: boolean
  disabled?: boolean
  className?: string
}) {
  const {t} = useTranslation('training')
  const labels = {
    reps: t(($) => $.reps),
    weight: type === 'ASSISTED_REPS' ? t(($) => $.assistance) : t(($) => $.weight),
    durationSeconds: t(($) => $.duration),
    distanceMeters: t(($) => $.distance),
  }
  const units = {
    reps: t(($) => $.times),
    weight: t(($) => $.kg),
    durationSeconds: t(($) => $.seconds),
    distanceMeters: t(($) => $.meters),
  }
  return (
    <div className={className ?? styles.values}>
      {valueFields(type).map((field) => {
        const limits = valueFieldLimits(field)
        return (
          <NumberField
            key={field}
            picker={false}
            label={labels[field]}
            unit={units[field]}
            value={value[field] ?? ''}
            min={limits.min}
            max={limits.max}
            step={limits.step}
            required={required}
            disabled={disabled}
            onValueChange={(next) =>
              onChange({...value, [field]: next === '' ? null : Number(next)})
            }
          />
        )
      })}
    </div>
  )
}

export function ValuesText({type, value}: { type: RecordType; value: Values }) {
  const {t} = useTranslation('training')
  const units = {
    reps: t(($) => $.times),
    weight: t(($) => $.kg),
    durationSeconds: t(($) => $.seconds),
    distanceMeters: t(($) => $.meters),
  }
  return (
    <span>
      {valueFields(type)
        .map((field) => (value[field] === null ? '—' : String(value[field]) + ' ' + units[field]))
        .join(' / ')}
    </span>
  )
}

export function RecordLabel({type}: { type: RecordType }) {
  const {t} = useTranslation('training')
  const labels = {
    reps: t(($) => $.reps),
    weight: type === 'ASSISTED_REPS' ? t(($) => $.assistance) : t(($) => $.weight),
    durationSeconds: t(($) => $.duration),
    distanceMeters: t(($) => $.distance),
  }
  return t(($) => $.recordAs, {
    fields: valueFields(type)
      .map((field) => labels[field])
      .join(' / '),
  })
}
