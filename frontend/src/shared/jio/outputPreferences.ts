import { useEffect, useSyncExternalStore } from 'react'
import { describeError, requestJson } from '@/shared/api/client'
import { useToast } from '@/shared/ui/toast/toastContext'

export type OutputPreferences = {
  expandReasoning: boolean
  expandTools: boolean
  autoCollapse: boolean
}
export type AgentPreferences = {
  trustLevel: 'READ_ONLY' | 'CONFIRM' | 'TRUSTED'
  version: number
  output: OutputPreferences
}
export const defaultOutput: OutputPreferences = {
  expandReasoning: false,
  expandTools: false,
  autoCollapse: true,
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
  current = { ...value, output: value.output ?? defaultOutput }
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

export function useAgentPreferences() {
  return useSyncExternalStore(subscribe, () => current)
}

export function useOutputPreferences() {
  return useSyncExternalStore(subscribe, () => current?.output ?? defaultOutput)
}

export function useAgentPreferencesSession(userId: string) {
  const toast = useToast()
  useEffect(() => {
    owner = userId
    current = undefined
    publish()
    if (!userId) return
    const abort = new AbortController()
    const refresh = () => {
      if (document.hidden) return
      void refreshAgentPreferences(abort.signal).catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'ai-output-preferences', error: describeError(failure) })
      })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      abort.abort()
      window.removeEventListener('focus', refresh)
      owner = ''
      current = undefined
      publish()
    }
  }, [userId, toast])
}
