import { requestJson } from './client'

export type UserStatus = 'ACTIVE' | 'DISABLED'
export type OnboardingStep = 'IDENTITY' | 'BODY' | 'COMPLETED'
export type User = {
  id: string
  username: string
  nickname: string | null
  avatarUrl: string | null
  status: UserStatus
  createdAt: string
  role: 'USER' | 'ADMIN'
  passwordEnabled: boolean
  onboardingStep: OnboardingStep
  locale?: 'zh-CN' | 'en-US' | null
}
export type Tier = 'FREE' | 'MEMBER' | 'PREMIUM' | 'DIRECT'
export type Membership = {
  tier: Tier
  status: 'NONE' | 'SCHEDULED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED'
  subscriptionTier: Tier | null
  startsAt: string | null
  expiresAt: string | null
}
export const getUser = (signal?: AbortSignal) => requestJson<User>('/api/v1/users/me', { signal })
export const getMembership = (signal?: AbortSignal) =>
  requestJson<Membership>('/api/v1/membership/me', { signal })
export const redeemMembershipCode = (code: string, confirmSwitch = false) =>
  requestJson<Membership>('/api/v1/membership/redeem', {
    method: 'POST',
    body: JSON.stringify({ code, confirmSwitch }),
  })
