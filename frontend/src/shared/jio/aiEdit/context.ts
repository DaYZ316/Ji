import { createContext, useContext } from 'react'
import type { ErrorDescription } from '@/shared/api/errors'
import type { AiEditProposal, AiEditTargetType, StopAiEditResult } from './api'

export type AiEditTargetRequest = {
  targetType: AiEditTargetType
  targetId?: string | null
  targetName: string
  timeZone?: string
  anchorEl?: HTMLElement | null
  scopeLabel?: string
  instructionPrefix?: string
}

export type AiEditContextValue = {
  pendingEdits: AiEditProposal[]
  open: boolean
  target?: AiEditTargetRequest
  anchorEl: HTMLElement | null
  proposal?: AiEditProposal
  loadingProposal: boolean
  submitting: boolean
  confirming: boolean
  discarding: boolean
  stopping: boolean
  busyProposalId: string | null
  adjustToken: number
  staleConflict: boolean
  error?: ErrorDescription
  hasPendingFor: (targetType: AiEditTargetType, targetId?: string | null) => boolean
  getPendingFor: (
    targetType: AiEditTargetType,
    targetId?: string | null,
  ) => AiEditProposal | undefined
  openForTarget: (target: AiEditTargetRequest) => void
  openProposal: (
    proposalId: string,
    anchorEl?: HTMLElement | null,
    options?: { adjust?: boolean },
  ) => void
  closeDialog: () => void
  submitInstruction: (instruction: string) => Promise<boolean>
  submitRefine: (instruction: string) => Promise<boolean>
  submitRebase: () => Promise<void>
  confirmCurrent: () => Promise<void>
  discardCurrent: () => Promise<void>
  stopCurrent: () => Promise<StopAiEditResult | null>
  confirmProposal: (proposalId: string) => Promise<void>
  discardProposal: (proposalId: string) => Promise<void>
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
