import { requestJson } from '@/shared/api/client'
import type { Credit, ExerciseTranslation } from './api'

export type RecordType =
  | 'WEIGHT_REPS'
  | 'BODYWEIGHT_REPS'
  | 'ASSISTED_REPS'
  | 'DURATION'
  | 'WEIGHT_DURATION'
  | 'DISTANCE_DURATION'
export type Provenance = {
  copiedFromId: string
  officialSourceId: string | null
  copiedFromName: string
}
export type ExerciseChoice = {
  id: string
  name: string
  origin: 'SYSTEM' | 'CUSTOM'
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
  recordType: RecordType
  thumbnail?: string | null
  provenance?: Provenance | null
}
export type ExerciseSnapshot = ExerciseChoice & {
  englishName?: string
  primaryMuscles?: string[]
  secondaryMuscles?: string[]
  equipment?: string[]
  category?: string
  difficulty?: string | null
  translations?: Partial<Record<'zh-CN' | 'en', Partial<ExerciseTranslation>>>
  instructions?: string
  tips?: string
  mistakes?: string
  credit?: Credit
  sourceCredit?: Credit | null
  media?: { path: string; caption: string; credit?: Credit }[]
}
export type ChoicePage = {
  items: ExerciseChoice[]
  page: number
  totalPages: number
  totalElements: number
}

export function searchExercises(query: string, view: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams({ query, view, page: String(page), size: '10' })
  return requestJson<ChoicePage>('/api/v1/exercises?' + params.toString(), { signal })
}
