import { requestJson } from '@/shared/api/client'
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

export const getProfile = (signal?: AbortSignal) =>
  requestJson<Profile>('/api/v1/users/me/profile', { signal })

export const saveProfile = (body: ProfileInput, signal?: AbortSignal) => {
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
  return requestJson<Profile>('/api/v1/users/me/profile', {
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
}

export const saveOnboardingIdentity = (body: Pick<ProfileInput, 'nickname' | 'email'>) =>
  requestJson<Profile>('/api/v1/users/me/onboarding/identity', {
    method: 'PUT',
    body: JSON.stringify(body),
  })

export const saveOnboardingBody = (
  body: Pick<ProfileInput, 'gender' | 'birthDate' | 'heightCm' | 'weightKg'>,
) =>
  requestJson<Profile>('/api/v1/users/me/onboarding/body', {
    method: 'PUT',
    body: JSON.stringify(body),
  })

export const skipOnboarding = () =>
  requestJson<Profile>('/api/v1/users/me/onboarding/skip', { method: 'POST' })
