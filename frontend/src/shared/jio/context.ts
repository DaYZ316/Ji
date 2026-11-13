import { createContext, useContext } from 'react'

export type JioContextRef = { workoutId?: string; planId?: string }
export type JioState = {
  open: boolean
  toolbarHost: HTMLDivElement | null
  setToolbarHost: (node: HTMLDivElement | null) => void
  titleHost: HTMLDivElement | null
  setTitleHost: (node: HTMLDivElement | null) => void
  taskId?: string
  context: JioContextRef
  show: (context?: JioContextRef) => void
  close: () => void
  select: (id: string) => void
  openTask: (id: string) => void
  getDraft: (id: string) => string
  saveDraft: (id: string, value: string) => void
  newTask: (context?: JioContextRef) => void
}
export const JioContext = createContext<JioState | null>(null)
export function useJio() {
  const state = useContext(JioContext)
  if (!state) throw new Error('JioProvider is required')
  return state
}
