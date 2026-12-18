import type { AiPlan } from '@/shared/account/aiPlan'
import { getAuthState, subscribeAuth } from '@/shared/api/client'

export type AiChannelSelection = {
  source: 'BUILTIN' | 'BYOK'
  connectionId: string | null
}

export type AiChannelConnection = {
  id: string
  name: string
  model: string
  keySaved: boolean
  visionSupported?: boolean
}

export type AiChannelsSnapshot = {
  selection: AiChannelSelection
  builtin: { enabled: boolean; name: string; model: string; visionSupported?: boolean }
  connections: AiChannelConnection[]
}

const STORAGE_KEY = 'ji.ai.channels'
export const AI_CHANNELS_REFRESH_EVENT = 'ji:ai-channels-refresh'

const listeners = new Set<() => void>()
let cachedUserId = ''
let cachedSnapshot: AiChannelsSnapshot | undefined
let cachedSerialized: string | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSelection(value: unknown): value is AiChannelSelection {
  if (!isRecord(value)) return false
  return (
    (value.source === 'BUILTIN' || value.source === 'BYOK') &&
    (value.connectionId === null || typeof value.connectionId === 'string')
  )
}

function isBuiltin(value: unknown): value is AiChannelsSnapshot['builtin'] {
  if (!isRecord(value)) return false
  return (
    typeof value.enabled === 'boolean' &&
    typeof value.name === 'string' &&
    typeof value.model === 'string' &&
    (value.visionSupported === undefined || typeof value.visionSupported === 'boolean')
  )
}

function isConnection(value: unknown): value is AiChannelConnection {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.model === 'string' &&
    typeof value.keySaved === 'boolean' &&
    (value.visionSupported === undefined || typeof value.visionSupported === 'boolean')
  )
}

function sanitize(settings: AiChannelsSnapshot): AiChannelsSnapshot {
  const source = settings.selection.source === 'BYOK' ? 'BYOK' : 'BUILTIN'
  return {
    selection: {
      source,
      connectionId: source === 'BYOK' ? settings.selection.connectionId : null,
    },
    builtin: {
      enabled: settings.builtin.enabled,
      name: settings.builtin.name,
      model: settings.builtin.model,
      ...(typeof settings.builtin.visionSupported === 'boolean'
        ? { visionSupported: settings.builtin.visionSupported }
        : {}),
    },
    connections: settings.connections.map(({ id, name, model, keySaved, visionSupported }) => ({
      id,
      name,
      model,
      keySaved,
      ...(typeof visionSupported === 'boolean' ? { visionSupported } : {}),
    })),
  }
}

export function isActiveChannelVisionSupported(
  snapshot: AiChannelsSnapshot | undefined,
  plan?: AiPlan,
  overrideSelection?: AiChannelSelection,
): boolean {
  if (!snapshot) return plan?.visionEnabled === true
  const selection = overrideSelection ?? snapshot.selection
  if (selection.source === 'BYOK') {
    const conn = selection.connectionId
      ? snapshot.connections.find((item) => item.id === selection.connectionId)
      : undefined
    if (!conn) return false
    return typeof conn.visionSupported === 'boolean'
      ? conn.visionSupported
      : plan?.visionEnabled === true
  }
  if (!snapshot.builtin.enabled) return false
  return typeof snapshot.builtin.visionSupported === 'boolean'
    ? snapshot.builtin.visionSupported
    : plan?.visionEnabled === true
}

function parseStored(raw: string, userId: string): AiChannelsSnapshot | undefined {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== 1 || parsed.userId !== userId) return undefined
    const data = parsed.data
    if (!isRecord(data)) return undefined
    if (
      !isSelection(data.selection) ||
      !isBuiltin(data.builtin) ||
      !Array.isArray(data.connections) ||
      !data.connections.every(isConnection)
    ) {
      return undefined
    }
    return sanitize({
      selection: data.selection,
      builtin: data.builtin,
      connections: data.connections,
    })
  } catch {
    return undefined
  }
}

function publish() {
  listeners.forEach((listener) => listener())
}

export function readAiChannels(userId: string): AiChannelsSnapshot | undefined {
  if (!userId) return undefined
  if (typeof localStorage === 'undefined') {
    return cachedUserId === userId ? cachedSnapshot : undefined
  }
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return cachedUserId === userId ? cachedSnapshot : undefined
  }
  if (raw === null) {
    cachedUserId = ''
    cachedSnapshot = undefined
    cachedSerialized = undefined
    return undefined
  }
  if (raw === cachedSerialized && userId === cachedUserId) {
    return cachedSnapshot
  }
  const parsed = parseStored(raw, userId)
  if (!parsed) return undefined
  cachedUserId = userId
  cachedSnapshot = parsed
  cachedSerialized = raw
  return cachedSnapshot
}

export function writeAiChannels(userId: string, settings: AiChannelsSnapshot): void {
  if (!userId) return
  const clean = sanitize(settings)
  const serialized = JSON.stringify({ version: 1, userId, data: clean })
  if (serialized === cachedSerialized && userId === cachedUserId) return
  cachedUserId = userId
  cachedSnapshot = clean
  cachedSerialized = serialized
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, serialized)
    } catch {
      /* Storage write is best-effort. */
    }
  }
  publish()
}

export function updateAiChannelSelection(userId: string, selection: AiChannelSelection): void {
  const current = readAiChannels(userId)
  if (!current) return
  writeAiChannels(userId, { ...current, selection })
}

export function clearAiChannels(): void {
  const hadMemory = cachedSnapshot !== undefined || cachedSerialized !== undefined
  cachedUserId = ''
  cachedSnapshot = undefined
  cachedSerialized = undefined
  let hadStorage = false
  if (typeof localStorage !== 'undefined') {
    try {
      hadStorage = localStorage.getItem(STORAGE_KEY) !== null
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* Storage removal is best-effort. */
    }
  }
  if (hadMemory || hadStorage) publish()
}

export function announceAiChannelsRefresh(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AI_CHANNELS_REFRESH_EVENT))
  }
}

const onStorage = (event: StorageEvent) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    publish()
  }
}

export function subscribeAiChannels(listener: () => void): () => void {
  if (listeners.size === 0 && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage)
    }
  }
}

subscribeAuth(() => {
  if (getAuthState().status === 'anonymous') clearAiChannels()
})
