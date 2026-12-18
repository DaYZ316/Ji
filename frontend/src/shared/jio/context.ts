import { createContext, useContext } from 'react'
import type { AiPlan } from '@/shared/account/aiPlan'

export type JioContextRef = {
  workoutId?: string
  workoutName?: string
  planId?: string
  planName?: string
}
export type JioActivity = 'idle' | 'thinking' | 'streaming'
export type AiUpgradeReason = 'quota_exceeded' | 'byok_required' | 'deep_required'
/** A message prepared outside the panel; request keeps repeated starts from reusing old text. */
export type JioPrompt = { message: string; request: number }
export type JioState = {
  open: boolean
  /** False for accounts whose plan does not include full/deep AI; entry controls hide or guide upgrade. */
  aiEnabled: boolean
  /** True when lightweight structured inline AI (meal parse, substitutes, adjustment, recap) is available. */
  fastAiEnabled?: boolean
  /** True when the active AI channel supports image/vision input. */
  visionEnabled?: boolean
  plan?: AiPlan
  refreshPlan?: () => void
  openUpgradeDialog?: (reason: AiUpgradeReason) => void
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
