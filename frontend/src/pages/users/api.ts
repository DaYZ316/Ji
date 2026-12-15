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

export type RedemptionCodeStatus = 'ACTIVE' | 'REDEEMED' | 'REVOKED'

export type CreatedRedemptionCode = {
  id: string
  code: string
  codeMask: string
  tier: Tier
  durationDays: number | null
  expiresAt: string | null
  batchNote: string | null
  createdAt: string
}

export type CreateRedemptionBatchInput = {
  tier: Exclude<Tier, 'FREE'>
  durationDays: number | null
  count: number
  batchNote?: string
}

export type CreateRedemptionBatchResult = {
  items: CreatedRedemptionCode[]
}

export type RedemptionCodeView = {
  id: string
  code: string | null
  codeMask: string
  tier: Tier
  durationDays: number | null
  status: RedemptionCodeStatus
  batchNote: string | null
  expiresAt: string | null
  createdBy: string
  createdByUsername: string | null
  createdAt: string
  redeemedBy: string | null
  redeemedByUsername: string | null
  redeemedAt: string | null
  revokedAt: string | null
}

export type RedemptionCodePage = {
  items: RedemptionCodeView[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export function createRedemptionCodes(input: CreateRedemptionBatchInput, signal?: AbortSignal) {
  return requestJson<CreateRedemptionBatchResult>('/api/v1/admin/membership/codes', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
}

export function getRedemptionCodes(
  params: {
    status: RedemptionCodeStatus | ''
    tier: Exclude<Tier, 'FREE'> | ''
    page: number
    size?: number
  },
  signal?: AbortSignal,
) {
  const search = new URLSearchParams({
    page: String(params.page),
    size: String(params.size ?? 20),
  })
  if (params.status) search.set('status', params.status)
  if (params.tier) search.set('tier', params.tier)
  return requestJson<RedemptionCodePage>('/api/v1/admin/membership/codes?' + search.toString(), {
    signal,
  })
}

export function revokeRedemptionCode(id: string, signal?: AbortSignal) {
  return requestJson<void>('/api/v1/admin/membership/codes/' + encodeURIComponent(id), {
    method: 'DELETE',
    signal,
  })
}

export type CreatedPointCode = {
  id: string
  code: string
  codeMask: string
  points: number
  expiresAt: string | null
  batchNote: string | null
  createdAt: string
}

export type CreatePointCodeBatchInput = {
  points: number
  count: number
  batchNote?: string
}

export type CreatePointCodeBatchResult = {
  items: CreatedPointCode[]
}

export type PointCodeView = {
  id: string
  code: string | null
  codeMask: string
  points: number
  status: RedemptionCodeStatus
  batchNote: string | null
  expiresAt: string | null
  createdBy: string | null
  createdByUsername: string | null
  createdAt: string
  redeemedBy: string | null
  redeemedByUsername: string | null
  redeemedAt: string | null
  revokedAt: string | null
}

export type PointCodePage = {
  items: PointCodeView[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export function createPointCodes(input: CreatePointCodeBatchInput, signal?: AbortSignal) {
  return requestJson<CreatePointCodeBatchResult>('/api/v1/admin/ai/point-codes', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
}

export function getPointCodes(
  params: {
    status: RedemptionCodeStatus | ''
    page: number
    size?: number
  },
  signal?: AbortSignal,
) {
  const search = new URLSearchParams({
    page: String(params.page),
    size: String(params.size ?? 20),
  })
  if (params.status) search.set('status', params.status)
  return requestJson<PointCodePage>('/api/v1/admin/ai/point-codes?' + search.toString(), {
    signal,
  })
}

export function revokePointCode(id: string, signal?: AbortSignal) {
  return requestJson<void>('/api/v1/admin/ai/point-codes/' + encodeURIComponent(id), {
    method: 'DELETE',
    signal,
  })
}
