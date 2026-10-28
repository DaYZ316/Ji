import { oauthWrite, requestJson } from '@/shared/api/client'

export type OAuthPurpose = 'LOGIN' | 'BIND' | 'PASSWORD_SETUP'
export type OAuthProvider = { id: string; displayName: string }
export type OAuthBinding = {
  id: string
  provider: string
  providerName: string
  displayName: string
}
export type OAuthPending = {
  provider: string
  providerName: string
  displayName: string
  profileName: string | null
  avatarUrl: string | null
  profileUrl: string | null
  email: string | null
  purpose: OAuthPurpose
  username: string | null
  returnTo: string
  expiresAt: string
}
export type OAuthReplacement = {
  username: string
  existing: OAuthBinding
  incomingDisplayName: string
}
export type OAuthBindingResult = {
  accessToken: string | null
  expiresAt: string | null
  returnTo: string | null
  replacement: OAuthReplacement | null
}
export const getOAuthPending = (signal?: AbortSignal) =>
  requestJson<OAuthPending>('/api/v1/auth/oauth/pending', { signal })
export const getOAuthProviders = (signal?: AbortSignal) =>
  requestJson<OAuthProvider[]>('/api/v1/auth/oauth/providers', { signal })
export const getOAuthBindings = (signal?: AbortSignal) =>
  requestJson<OAuthBinding[]>('/api/v1/users/me/oauth-identities', { signal })
export const startOAuth = (provider: string, purpose: OAuthPurpose) =>
  oauthWrite<{ authorizationUrl: string }>(
    `/api/v1/auth/oauth/${encodeURIComponent(provider)}/start`,
    'POST',
    { purpose, returnTo: '/account' },
  )
export const bindOAuth = (username: string, password: string, expectedBindingId?: string) =>
  oauthWrite<OAuthBindingResult>('/api/v1/auth/oauth/pending/bind', 'POST', {
    username,
    password,
    replace: expectedBindingId !== undefined,
    expectedBindingId,
  })
export const registerOAuth = (username: string, password: string) =>
  oauthWrite<OAuthBindingResult>('/api/v1/auth/oauth/pending/register', 'POST', {
    username,
    password,
  })
export const cancelOAuth = () => oauthWrite<void>('/api/v1/auth/oauth/pending', 'DELETE')
export const setupOAuthPassword = (password: string) =>
  oauthWrite('/api/v1/auth/oauth/pending/password', 'POST', { password })
export const unlinkOAuth = (binding: OAuthBinding, username: string, password: string) =>
  oauthWrite(`/api/v1/auth/oauth/bindings/${encodeURIComponent(binding.provider)}`, 'DELETE', {
    username,
    password,
    expectedBindingId: binding.id,
  })
