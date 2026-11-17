import { useEffect, useRef, useState } from 'react'
import { requestJson } from '@/shared/api/client'
import type { Connection } from './AiSettings'
import { startPolling, type QuotaView } from './aiUsage'

export function useOfficialQuotas(
  connection: Connection | undefined,
  scope: 'official' | 'personal' = 'official',
) {
  const [views, setViews] = useState<Record<string, QuotaView | null>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  const refresh = useRef<(id: string) => void>(() => {})

  useEffect(() => {
    if (!connection) return
    const id = connection.id
    const abort = new AbortController()
    const pending = new Set<string>()
    async function load(manual = false) {
      if (abort.signal.aborted || pending.has(id)) return
      pending.add(id)
      setLoading((old) => ({ ...old, [id]: true }))
      try {
        const view = await requestJson<QuotaView>(
          (scope === 'official' ? '/api/v1/admin/ai/connections/' : '/api/v1/ai/connections/') +
            id +
            '/quota?refresh=' +
            String(manual),
          { signal: abort.signal, timeoutMs: 10000 },
        )
        if (!abort.signal.aborted) setViews((old) => ({ ...old, [id]: view }))
      } catch {
        if (!abort.signal.aborted)
          setViews((old) => ({
            ...old,
            [id]: old[id] ? { ...old[id], stale: true, status: 'UNAVAILABLE' } : null,
          }))
      } finally {
        pending.delete(id)
        if (!abort.signal.aborted) setLoading((old) => ({ ...old, [id]: false }))
      }
    }
    refresh.current = (requested) => {
      if (requested === id) void load(true)
    }
    function update() {
      if (document.visibilityState !== 'visible') return
      void load()
    }
    const stop = startPolling(update, document)
    return () => {
      stop()
      abort.abort()
      refresh.current = () => {}
    }
  }, [connection, scope])

  return { views, loading, refresh: (id: string) => refresh.current(id) }
}
