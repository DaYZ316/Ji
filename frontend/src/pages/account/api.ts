import { requestJson } from '@/shared/api/client'

export type Profile = {
  nickname: string | null
  email: string | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null
  birthDate: string | null
  heightCm: number | null
  weightKg: number | null
  updatedAt: string | null
  avatarUrl: string | null
}
export type ProfileInput = Omit<Profile, 'updatedAt' | 'avatarUrl'>

export const getProfile = (signal?: AbortSignal) =>
  requestJson<Profile>('/api/v1/users/me/profile', { signal })

export const saveProfile = (body: ProfileInput, signal?: AbortSignal) => {
  const { nickname, email, gender, birthDate, heightCm, weightKg } = body
  return requestJson<Profile>('/api/v1/users/me/profile', {
    method: 'PUT',
    body: JSON.stringify({ nickname, email, gender, birthDate, heightCm, weightKg }),
    signal,
  })
}

export const patchProfile = (body: Partial<ProfileInput> & { avatarUrl?: string | null }) =>
  requestJson<Profile>('/api/v1/users/me/profile', { method: 'PATCH', body: JSON.stringify(body) })
