import { createContext, useContext } from 'react'

export type JioContextRef = { workoutId?: string; planId?: string }
export type JioActivity = 'idle' | 'thinking' | 'streaming'
/** A message prepared outside the panel; request keeps repeated starts from reusing old text. */
export type JioPrompt = { message: string; request: number }
export type JioState = {
  open: boolean
  /** False for accounts whose plan does not include AI; entry controls hide rather than fail. */
  aiEnabled: boolean
  activity: JioActivity
  setActivity: (activity: JioActivity) => void
  toolbarHost: HTMLDivElement | null
  setToolbarHost: (node: HTMLDivElement | null) => void
  titleHost: HTMLDivElement | null
  setTitleHost: (node: HTMLDivElement | null) => void
  displayMode: 'docked' | 'expanded'
  setDisplayMode: (mode: 'docked' | 'expanded') => void
  conversationRequest: number
  taskId?: string
  context: JioContextRef
  prompt?: JioPrompt
  show: (context?: JioContextRef) => void
  close: () => void
  select: (id: string) => void
  openTask: (id: string) => void
  getDraft: (id: string) => string
  saveDraft: (id: string, value: string) => void
  newTask: (context?: JioContextRef) => void
  startTask: (message: string, context?: JioContextRef) => void
}
export const JioContext = createContext<JioState | null>(null)

export function useJio() {
  const state = useContext(JioContext)
  if (!state) throw new Error('JioProvider is required')
  return state
}
