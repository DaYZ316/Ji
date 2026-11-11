import { useTranslation } from 'react-i18next'
import { NumberField } from '@/shared/ui/NumberField'
import type { RecordType } from '@/shared/exercises/catalog'
import type { Values } from './api'
import styles from './Training.module.css'

type Field = keyof Values
const valueFields = (type: RecordType): Field[] => {
  switch (type) {
    case 'WEIGHT_REPS':
    case 'ASSISTED_REPS':
      return ['weight', 'reps']
    case 'BODYWEIGHT_REPS':
      return ['reps']
    case 'DURATION':
      return ['durationSeconds']
    case 'WEIGHT_DURATION':
      return ['weight', 'durationSeconds']
    case 'DISTANCE_DURATION':
      return ['distanceMeters', 'durationSeconds']
  }
}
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
  const { t } = useTranslation('training')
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
      {valueFields(type).map((field) => (
        <NumberField
          key={field}
          picker={false}
          label={labels[field]}
          unit={units[field]}
          value={value[field] ?? ''}
          min={field === 'weight' ? 0 : field === 'reps' ? 1 : 0.001}
          max={
            field === 'distanceMeters' ? 10000000 : field === 'durationSeconds' ? 604800 : 100000
          }
          step={field === 'reps' ? 1 : 0.001}
          required={required}
          disabled={disabled}
          onValueChange={(next) =>
            onChange({ ...value, [field]: next === '' ? null : Number(next) })
          }
        />
      ))}
    </div>
  )
}
export function ValuesText({ type, value }: { type: RecordType; value: Values }) {
  const { t } = useTranslation('training')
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
export function RecordLabel({ type }: { type: RecordType }) {
  const { t } = useTranslation('training')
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
