import { useEffect, useSyncExternalStore } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'

export type OutputPreferences = {
  expandReasoning: boolean
  expandTools: boolean
  autoCollapse: boolean
}
export type PermissionDomain =
  | 'NUTRITION'
  | 'BODY_METRICS'
  | 'PROFILE'
  | 'TRAINING_PLANS'
  | 'EXERCISES'
  | 'WORKOUTS'
  | 'MEMORY'
  | 'RESEARCH'
export type PermissionAccess = 'READ' | 'WRITE'
export type PermissionItem = {
  id: string
  access: PermissionAccess
}
export type PermissionGroup = {
  domain: PermissionDomain
  items: PermissionItem[]
}
export type PermissionPreferences = {
  disabledTools: string[]
  catalog: PermissionGroup[]
}
export type AgentPreferences = {
  trustLevel?: 'READ_ONLY' | 'CONFIRM' | 'TRUSTED'
  version: number
  output: OutputPreferences
  permissions: PermissionPreferences
}
export const defaultOutput: OutputPreferences = {
  expandReasoning: false,
  expandTools: false,
  autoCollapse: true,
}
export const defaultPermissions: PermissionPreferences = {
  disabledTools: [],
  catalog: [],
}
let owner = ''
let current: AgentPreferences | undefined
const listeners = new Set<() => void>()
const publish = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function acceptAgentPreferences(value: AgentPreferences) {
  if (current && value.version < current.version) return
  current = {
    ...value,
    output: value.output ?? defaultOutput,
    permissions: value.permissions ?? defaultPermissions,
  }
  publish()
}

export async function refreshAgentPreferences(signal: AbortSignal) {
  const user = owner
  const value = await requestJson<AgentPreferences>('/api/v1/ai/agent-preferences', { signal })
  if (!signal.aborted && user === owner) acceptAgentPreferences(value)
  return value
}

export async function saveOutputPreferences(
  output: OutputPreferences,
  version: number,
  signal: AbortSignal,
) {
  const user = owner
  const value = await requestJson<AgentPreferences>('/api/v1/ai/agent-preferences', {
    method: 'PUT',
    signal,
    body: JSON.stringify({ operationId: crypto.randomUUID(), version, output }),
  })
  if (!signal.aborted && user === owner) acceptAgentPreferences(value)
  return value
}

export async function savePermissionPreferences(
  disabledTools: string[],
  version: number,
  signal: AbortSignal,
) {
  const user = owner
  const value = await requestJson<AgentPreferences>('/api/v1/ai/agent-preferences', {
    method: 'PUT',
    signal,
    body: JSON.stringify({ operationId: crypto.randomUUID(), version, disabledTools }),
  })
  if (!signal.aborted && user === owner) acceptAgentPreferences(value)
  return value
}

export function useAgentPreferences() {
  return useSyncExternalStore(subscribe, () => current)
}

export function useOutputPreferences() {
  return useSyncExternalStore(subscribe, () => current?.output ?? defaultOutput)
}

const FOCUS_REFRESH_COOLDOWN_MS = 30_000

export function useAgentPreferencesSession(userId: string) {
  const toast = useToast()
  useEffect(() => {
    owner = userId
    current = undefined
    publish()
    if (!userId) return
    const abort = new AbortController()
    let lastFetchedAt = 0
    const refresh = (force = false) => {
      if (document.hidden) return
      const now = Date.now()
      if (!force && now - lastFetchedAt < FOCUS_REFRESH_COOLDOWN_MS) return
      lastFetchedAt = now
      void refreshAgentPreferences(abort.signal).catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'ai-output-preferences', error: describeError(failure) })
      })
    }
    const onFocus = () => refresh(false)
    refresh(true)
    window.addEventListener('focus', onFocus)
    return () => {
      abort.abort()
      window.removeEventListener('focus', onFocus)
      owner = ''
      current = undefined
      publish()
    }
  }, [userId, toast])
}
