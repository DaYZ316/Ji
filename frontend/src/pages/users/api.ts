import { requestJson } from '@/shared/api/client'
import type { User, Tier, UserStatus, Membership } from '@/shared/api/account'
export type AdminUser = User & { tier: Tier }
export type UserPage = {
  items: AdminUser[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
export const getUsers = (
  query: string,
  page: number,
  status: UserStatus | '',
  signal?: AbortSignal,
) =>
  requestJson<UserPage>(
    '/api/v1/admin/users?' +
      new URLSearchParams({
        query,
        page: String(page),
        size: '20',
        ...(status ? { status } : {}),
      }).toString(),
    { signal },
  )

export type UserDetail = {
  user: User & {
    latestStatusChange: {
      actorId: string
      actorUsername: string
      previousStatus: UserStatus
      status: UserStatus
      reason: string
      createdAt: string
    } | null
  }
  membership: Membership
}
export const getUserDetail = (id: string, signal?: AbortSignal) =>
  requestJson<UserDetail>('/api/v1/admin/users/' + encodeURIComponent(id), { signal })

export const changeUserStatus = (
  id: string,
  status: UserStatus,
  reason: string,
  signal?: AbortSignal,
) =>
  requestJson<UserDetail>('/api/v1/admin/users/' + encodeURIComponent(id) + '/status', {
    method: 'PUT',
    body: JSON.stringify({ status, reason }),
    signal,
  })
