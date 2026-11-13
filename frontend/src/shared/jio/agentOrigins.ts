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
