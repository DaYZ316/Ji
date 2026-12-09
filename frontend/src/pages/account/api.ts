import { requestJson } from '@/shared/api/client'
import { invalidateTags } from '@/shared/api/queryCache'
import type { OnboardingStep } from '@/shared/api/account'

export type Profile = {
  nickname: string | null
  email: string | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null
  birthDate: string | null
  heightCm: number | null
  weightKg: number | null
  trainingGoal: string | null
  trainingExperience: 'BEGINNER' | 'SOME' | 'REGULAR' | null
  trainingLocation: string | null
  trainingLimitations: string | null
  updatedAt: string | null
  avatarUrl: string | null
  onboardingStep: OnboardingStep
}
export type ProfileInput = Omit<Profile, 'updatedAt' | 'avatarUrl' | 'onboardingStep'>
export type AvatarResult = { avatarUrl: string | null }

export const getProfile = (signal?: AbortSignal) =>
  requestJson<Profile>('/api/v1/users/me/profile', { signal })

export const saveProfile = async (body: ProfileInput, signal?: AbortSignal) => {
  const {
    nickname,
    email,
    gender,
    birthDate,
    heightCm,
    weightKg,
    trainingGoal,
    trainingExperience,
    trainingLocation,
    trainingLimitations,
  } = body
  const saved = await requestJson<Profile>('/api/v1/users/me/profile', {
    method: 'PUT',
    body: JSON.stringify({
      nickname,
      email,
      gender,
      birthDate,
      heightCm,
      weightKg,
      trainingGoal,
      trainingExperience,
      trainingLocation,
      trainingLimitations,
    }),
    signal,
  })
  invalidateTags(['account:me'])
  return saved
}

export const saveOnboardingIdentity = async (body: Pick<ProfileInput, 'nickname' | 'email'>) => {
  const saved = await requestJson<Profile>('/api/v1/users/me/onboarding/identity', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
  invalidateTags(['account:me'])
  return saved
}

export const saveOnboardingBody = async (
  body: Pick<ProfileInput, 'gender' | 'birthDate' | 'heightCm' | 'weightKg'>,
) => {
  const saved = await requestJson<Profile>('/api/v1/users/me/onboarding/body', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
  invalidateTags(['account:me'])
  return saved
}

export const skipOnboarding = async () => {
  const saved = await requestJson<Profile>('/api/v1/users/me/onboarding/skip', { method: 'POST' })
  invalidateTags(['account:me'])
  return saved
}

export const uploadAvatar = async (blob: Blob, signal?: AbortSignal) => {
  const form = new FormData()
  form.append('file', blob, 'avatar.jpg')
  const saved = await requestJson<AvatarResult>('/api/v1/users/me/avatar', {
    method: 'POST',
    body: form,
    signal,
    timeoutMs: 20000,
  })
  invalidateTags(['account:me'])
  return saved
}

export const deleteAvatar = async (signal?: AbortSignal) => {
  const saved = await requestJson<AvatarResult>('/api/v1/users/me/avatar', {
    method: 'DELETE',
    signal,
  })
  invalidateTags(['account:me'])
  return saved
}
