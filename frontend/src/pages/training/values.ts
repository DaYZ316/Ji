import type { RecordType } from '@/shared/exercises/catalog'
import type { Values } from './api'

export type ValueField = keyof Values

export const valueFields = (type: RecordType): ValueField[] => {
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

export function valueFieldLimits(field: ValueField) {
  return {
    min: field === 'weight' ? 0 : field === 'reps' ? 1 : 0.001,
    max: field === 'distanceMeters' ? 10000000 : field === 'durationSeconds' ? 604800 : 100000,
    step: field === 'reps' ? 1 : 0.001,
  }
}
