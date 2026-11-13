import type { ErrorDescription } from '@/shared/api/errors'
import { createContext, useContext } from 'react'
import type { OnboardingStep, User } from '@/shared/api/account'

export const CurrentUser = createContext<{
  user?: User
  error?: ErrorDescription
  updateAvatar: (avatarUrl: string | null) => void
  updateNickname: (nickname: string | null) => void
  updateOnboardingStep: (step: OnboardingStep) => void
}>({
  updateNickname() {},
  updateAvatar() {},
  updateOnboardingStep() {},
})

export function useCurrentUser() {
  return useContext(CurrentUser)
}
