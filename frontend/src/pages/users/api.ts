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
        size: '10',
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

export type Migration = {
  id: string
  version: string | null
  description: string
  script: string
  state: string
  installedOn: string | null
  installedBy: string | null
  executionTimeMs: number | null
  checksum: number | null
  sql: string | null
}
export type FlywaySnapshot = {
  schema: string
  currentVersion: string | null
  pendingCount: number
  validation: 'VALID' | 'INVALID' | 'UNKNOWN'
  checkedAt: string
  migrations: Migration[]
}

let latestSnapshot: FlywaySnapshot | undefined

export async function getFlywaySnapshot(signal?: AbortSignal) {
  const snapshot = await requestJson<FlywaySnapshot>('/api/v1/admin/flyway', { signal })
  latestSnapshot = snapshot
  return snapshot
}

export function cachedFlywayMigration(id: string) {
  return latestSnapshot?.migrations.find((migration) => migration.id === id)
}
