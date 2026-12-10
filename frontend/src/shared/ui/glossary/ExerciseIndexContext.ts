import { createContext, useContext } from 'react'
import type { ExerciseIndexItem } from '@/shared/exercises/api'
import type { ExerciseNameMatcher } from './exerciseMatcher'

export const ExerciseIndexContext = createContext<ExerciseNameMatcher | null>(null)
export const ExerciseIndexItemsContext = createContext<readonly ExerciseIndexItem[]>([])

export function useExerciseMatcher(): ExerciseNameMatcher | null {
  return useContext(ExerciseIndexContext)
}

export function useExerciseIndexItems(): readonly ExerciseIndexItem[] {
  return useContext(ExerciseIndexItemsContext)
}
