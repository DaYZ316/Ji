import { createContext } from 'react'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import type { GlossaryTermId } from './terms'

export type GlossaryContextValue = {
  activeKind: 'term' | 'exercise' | null
  activeTerm: GlossaryTermId | null
  activeExerciseId: string | null
  activeAnchor: HTMLElement | null
  panelId: string
  toggle: (term: GlossaryTermId, anchor: HTMLElement) => void
  toggleExercise: (exerciseId: string, anchor: HTMLElement, snapshot?: ExerciseSnapshot) => void
  close: () => void
}

export const GlossaryContext = createContext<GlossaryContextValue | null>(null)
