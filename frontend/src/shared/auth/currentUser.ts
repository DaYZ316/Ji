import type { ErrorDescription } from '@/shared/api/errors'
import { createContext, useContext } from 'react'
import type { User } from '@/shared/api/account'

export const CurrentUser = createContext<{
  user?: User
  error?: ErrorDescription
  updateNickname: (nickname: string | null) => void
}>({ updateNickname() {} })
export function useCurrentUser() {
  return useContext(CurrentUser)
}
