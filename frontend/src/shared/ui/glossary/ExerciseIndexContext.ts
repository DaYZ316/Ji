import { createContext, useContext } from 'react'
import type { ExerciseNameMatcher } from './exerciseMatcher'

export const ExerciseIndexContext = createContext<ExerciseNameMatcher | null>(null)

export function useExerciseMatcher(): ExerciseNameMatcher | null {
  return useContext(ExerciseIndexContext)
}
