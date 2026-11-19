import { requestJson } from '@/shared/api/client'
import type { Membership, Tier, User, UserStatus } from '@/shared/api/account'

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

export const changeUserMembership = (id: string, tier: Tier, signal?: AbortSignal) =>
  requestJson<UserDetail>('/api/v1/admin/users/' + encodeURIComponent(id) + '/membership', {
    method: 'PUT',
    body: JSON.stringify({ tier }),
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
}
export type MigrationDetail = Migration & { sql: string | null }
export type FlywaySnapshot = {
  schema: string
  currentVersion: string | null
  pendingCount: number
  validation: 'VALID' | 'INVALID' | 'UNKNOWN'
  checkedAt: string
  states: string[]
  allCount: number
  page: number
  size: number
  totalElements: number
  totalPages: number
  migrations: Migration[]
}
type SnapshotQuery = {
  page: number
  query: string
  status: string
  refresh?: boolean
}

export async function getFlywaySnapshot(params: SnapshotQuery, signal?: AbortSignal) {
  const search = new URLSearchParams({ page: String(params.page), size: '10' })
  if (params.query.trim()) search.set('query', params.query.trim())
  if (params.status) search.set('status', params.status)
  if (params.refresh) search.set('refresh', 'true')
  return requestJson<FlywaySnapshot>('/api/v1/admin/flyway?' + search.toString(), {
    signal,
    timeoutMs: 20000,
  })
}

export function getFlywayMigration(id: string, signal?: AbortSignal) {
  return requestJson<MigrationDetail>('/api/v1/admin/flyway/' + encodeURIComponent(id), {
    signal,
    timeoutMs: 20000,
  })
}
