import { requestJson } from './client'
export type User = { id: string; username: string; createdAt: string }
export type Tier = 'FREE' | 'MEMBER' | 'PREMIUM'
export type Membership = { tier: Tier; status: 'NONE' | 'SCHEDULED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED'; subscriptionTier: Tier | null; startsAt: string | null; expiresAt: string | null }
export const tierName: Record<Tier, string> = { FREE: '普通用户', MEMBER: '会员', PREMIUM: '高级会员' }
export const statusName: Record<Membership['status'], string> = { NONE: '暂无订阅', SCHEDULED: '尚未生效', ACTIVE: '有效', EXPIRED: '已到期', REVOKED: '已撤销' }
export const getUser = (signal?: AbortSignal) => requestJson<User>('/api/v1/users/me', { signal })
export const getMembership = (signal?: AbortSignal) => requestJson<Membership>('/api/v1/membership/me', { signal })
export function date(value: string) { return new Date(value).toLocaleString('zh-CN') }
