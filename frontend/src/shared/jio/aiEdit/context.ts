import { createContext, useContext } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'
import type { AiEditProposal, AiEditTargetType } from './api'

export type AiEditTargetRequest = {
  targetType: AiEditTargetType
  targetId?: string | null
  targetName: string
  timeZone?: string
}

export type AiEditContextValue = {
  pendingEdits: AiEditProposal[]
  open: boolean
  target?: AiEditTargetRequest
  proposal?: AiEditProposal
  loadingProposal: boolean
  submitting: boolean
  confirming: boolean
  discarding: boolean
  staleConflict: boolean
  error?: ErrorDescription
  hasPendingFor: (targetType: AiEditTargetType, targetId?: string | null) => boolean
  getPendingFor: (
    targetType: AiEditTargetType,
    targetId?: string | null,
  ) => AiEditProposal | undefined
  openForTarget: (target: AiEditTargetRequest) => void
  openProposal: (proposalId: string) => void
  closeDialog: () => void
  submitInstruction: (instruction: string) => Promise<boolean>
  submitRefine: (instruction: string) => Promise<boolean>
  submitRebase: () => Promise<void>
  confirmCurrent: () => Promise<void>
  discardCurrent: () => Promise<void>
  clearError: () => void
}

export const AiEditContext = createContext<AiEditContextValue | null>(null)

export function useAiEdit() {
  const value = useContext(AiEditContext)
  if (!value) {
    throw new Error('AiEditProvider is required')
  }
  return value
}
