import { requestJson } from '@/shared/api/client'
import type { User, Tier } from '@/shared/api/account'
export type AdminUser = User & { tier: Tier }
export type UserPage = {
  items: AdminUser[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
export const getUsers = (query: string, page: number, signal?: AbortSignal) =>
  requestJson<UserPage>(
    '/api/v1/admin/users?' +
      new URLSearchParams({ query, page: String(page), size: '20' }).toString(),
    { signal },
  )
