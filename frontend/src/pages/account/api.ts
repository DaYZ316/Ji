import { requestJson } from '@/shared/api/client'

export type Profile = {
  nickname: string | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null
  birthDate: string | null
  heightCm: number | null
  weightKg: number | null
  updatedAt: string | null
}
export type ProfileInput = Omit<Profile, 'updatedAt'>

export const getProfile = (signal?: AbortSignal) =>
  requestJson<Profile>('/api/v1/users/me/profile', { signal })

export const saveProfile = (body: ProfileInput, signal?: AbortSignal) => {
  const { nickname, gender, birthDate, heightCm, weightKg } = body
  return requestJson<Profile>('/api/v1/users/me/profile', {
    method: 'PUT',
    body: JSON.stringify({ nickname, gender, birthDate, heightCm, weightKg }),
    signal,
  })
}
