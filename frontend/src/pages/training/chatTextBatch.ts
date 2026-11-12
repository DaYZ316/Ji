import type { ChatEvent } from '@/shared/jio/chatApi'
import type { Entry } from './jioApi'

/** Preserve event barriers; only consecutive snapshots of the same reply can collapse. */
export function createChatTextBatch(deliver: (event: ChatEvent) => void) {
  let pending: ChatEvent | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    const event = pending
    pending = undefined
    if (event) deliver(event)
  }
  return {
    push(event: ChatEvent) {
      if (event.kind === 'TEXT' && event.data.streamState === 'STREAMING') {
        if (pending && pending.data.entryId !== event.data.entryId) flush()
        if (
          pending?.data.revision !== undefined &&
          event.data.revision !== undefined &&
          event.data.revision < pending.data.revision
        )
          return
        pending = event
        timer ??= setTimeout(flush, 0)
      } else {
        flush()
        deliver(event)
      }
    },
    flush,
    dispose() {
      clearTimeout(timer)
      pending = undefined
    },
  }
}

export function replaceChatEntry(entries: Entry[], entry: Entry): Entry[] {
  const index = entries.findIndex((item) => item.id === entry.id)
  if (index >= 0) {
    const before = entries[index]
    if (
      typeof before.content !== 'string' &&
      typeof entry.content !== 'string' &&
      before.content.rationale === entry.content.rationale &&
      before.content.streamState === entry.content.streamState &&
      before.content.revision === entry.content.revision &&
      JSON.stringify(before.content.reasoning) === JSON.stringify(entry.content.reasoning)
    )
      return entries
    const next = entries.slice()
    next[index] = entry
    return next
  }
  const next = entries.slice()
  const insert = next.findIndex(
    (item) =>
      item.createdAt.localeCompare(entry.createdAt) < 0 ||
      (item.createdAt === entry.createdAt && item.id.localeCompare(entry.id) < 0),
  )
  next.splice(insert < 0 ? next.length : insert, 0, entry)
  return next
}
