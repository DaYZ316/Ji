import type { ErrorDescription } from '@/shared/api/errors'
import { createContext, useContext } from 'react'
import type { User } from '@/shared/api/account'

export const CurrentUser = createContext<{
  user?: User
  error?: ErrorDescription
  retry: () => void
}>({
  retry: () => {},
})
export function useCurrentUser() {
  return useContext(CurrentUser)
}
