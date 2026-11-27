export type AgentNavigationTarget =
  | 'home'
  | 'profile'
  | 'account'
  | 'aiSettings'
  | 'exercises'
  | 'exercise'
  | 'training'
  | 'weeklySchedule'
  | 'plan'
  | 'planEdit'
  | 'history'
  | 'workout'
  | 'memories'
  | 'page'

// A fresh page must never replay navigation from restored server history.
const origins = new Set<string>()
const navigations = new Set<string>()

export function registerAgentOrigin(operationId: string) {
  origins.add(operationId)
  if (origins.size > 100) origins.delete(origins.values().next().value!)
}

export function isAgentOrigin(operationId: string) {
  return origins.has(operationId)
}

export function canPromptAgentNavigation(
  operationId: string,
  callId: string,
  active: boolean,
  visible: boolean,
) {
  return active && visible && isAgentOrigin(operationId) && !navigations.has(callId)
}

export function cancelAgentNavigation(operationId: string, callId: string) {
  if (!isAgentOrigin(operationId) || navigations.has(callId)) return undefined
  navigations.add(callId)
  return 'CANCELLED' as const
}

export function agentNavigationTarget(destination: string): AgentNavigationTarget {
  if (destination === '/home') return 'home'
  if (destination === '/profile') return 'profile'
  if (destination === '/account#ai') return 'aiSettings'
  if (destination === '/account') return 'account'
  if (destination === '/exercises') return 'exercises'
  if (/^\/exercises\/[^/]+$/.test(destination)) return 'exercise'
  if (destination === '/training#schedule') return 'weeklySchedule'
  if (destination === '/training') return 'training'
  if (/^\/training\/plans\/[^/]+\/read$/.test(destination)) return 'plan'
  if (/^\/training\/plans\/[^/]+$/.test(destination)) return 'planEdit'
  if (destination === '/training/history') return 'history'
  if (/^\/training\/workouts\/[^/]+$/.test(destination)) return 'workout'
  if (destination === '/ai/memories') return 'memories'
  return 'page'
}

export function performAgentNavigation(
  operationId: string,
  callId: string,
  active: boolean,
  visible: boolean,
  open: () => boolean,
) {
  if (!active || !visible || !isAgentOrigin(operationId) || navigations.has(callId))
    return undefined
  navigations.add(callId)
  try {
    return open() ? 'SUCCEEDED' : 'CANCELLED'
  } catch {
    return 'UNAVAILABLE'
  }
}
