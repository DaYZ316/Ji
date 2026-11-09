import { replyScope, subscribeReplyScope, type ReplySnapshot } from '@/shared/jio/replyMessages'
import { createReplyPainter } from './replyPainter'
import { replyWorker } from './replyWorkerClient'
import type { ReplyNode, ReplyPatch, ReplyWorkerResult } from './replyProtocol'

type ViewState = { roots: string[]; fallback?: string; tail?: string; pending: boolean }
const empty: ViewState = { roots: [], fallback: '', pending: true }
let serial = 0
const documents = new Map<string, ReplyDocument>()
subscribeReplyScope(() => {
  documents.forEach((document) => document.dispose())
  documents.clear()
})

export function getReplyDocument(key: string) {
  let document = documents.get(key)
  if (!document) {
    document = new ReplyDocument(key)
    documents.set(key, document)
  }
  return document
}
function writeText(element: HTMLElement, value: string) {
  const child = element.firstChild
  if (child?.nodeType === 3) {
    const text = child as Text
    if (value === text.data) return
    if (value.startsWith(text.data)) text.appendData(value.slice(text.length))
    else if (text.data.startsWith(value)) text.deleteData(value.length, text.length - value.length)
    else text.data = value
  } else element.textContent = value
}
const semantic = (node: ReplyNode) =>
  JSON.stringify([node.kind, node.tag, node.props, node.children, node.value, node.chunked])
function mergePatch(before: ReplyPatch, next: ReplyPatch): ReplyPatch {
  const nodes = new Map(before.nodes.map((node) => [node.id, node]))
  const removed = new Set(before.removed)
  next.removed.forEach((id) => {
    nodes.delete(id)
    removed.add(id)
  })
  next.nodes.forEach((node) => {
    nodes.set(node.id, node)
    removed.delete(node.id)
  })
  return {
    ...next,
    baseRevision: before.baseRevision,
    nodes: [...nodes.values()],
    removed: [...removed],
    roots: next.roots ?? before.roots,
    texts: next.texts ?? before.texts,
  }
}

export class ReplyDocument {
  private job = ''
  private scope = replyScope()
  private source?: ReplySnapshot
  private applied = 0
  private appliedLength = 0
  private appendOnly = true
  private terminal = 0
  private deferred?: ReplyPatch
  private state: ViewState = empty
  private nodes = new Map<string, ReplyNode>()
  private rendered = new Map<string, ReplyNode>()
  private listeners = new Map<string, Set<() => void>>()
  private views = new Set<() => void>()
  private bindings = new Map<string, Set<HTMLElement>>()
  private waiting = new Map<HTMLElement, string>()
  private texts: string[] = []
  private cursor = 0
  private animate = false
  private failed = false
  private fallbackRevision = 0
  private disposed = false
  private leases = new Map<object, { animate: boolean; progress?: () => void }>()
  private parser?: ReturnType<typeof replyWorker>
  private painter?: ReturnType<typeof createReplyPainter>
  private key: string
  constructor(key: string) {
    this.key = key
  }
  get = () => this.state
  subscribe = (listener: () => void) => {
    this.views.add(listener)
    return () => {
      this.views.delete(listener)
    }
  }
  node(id: string) {
    return this.rendered.get(id)
  }
  subscribeNode(id: string, listener: () => void) {
    let listeners = this.listeners.get(id)
    if (!listeners) {
      listeners = new Set()
      this.listeners.set(id, listeners)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (!listeners.size) this.listeners.delete(id)
    }
  }
  private publish(state: ViewState) {
    this.state = state
    this.views.forEach((fn) => fn())
  }
  retain(lease: object, animate: boolean, progress?: () => void) {
    if (this.disposed) {
      this.source = undefined
      this.applied = 0
      this.appliedLength = 0
      this.appendOnly = true
      this.terminal = 0
      this.deferred = undefined
      this.state = empty
      this.nodes.clear()
      this.rendered.clear()
      this.texts = []
      this.cursor = 0
      this.failed = false
      this.fallbackRevision = 0
      documents.set(this.key, this)
    }
    this.disposed = false
    this.leases.set(lease, { animate, progress })
    if (!this.parser) {
      this.job = this.key + '@' + ++serial
      this.parser = replyWorker(this.job, {
        result: (result) => this.result(result),
        failed: () => this.failure(),
      })
      this.painter = createReplyPainter('', (value) => this.paint(value.length))
    }
    this.setMode(lease, animate, progress)
  }
  setMode(lease: object, animate: boolean, progress?: () => void) {
    this.leases.set(lease, { animate, progress })
    this.animate = [...this.leases.values()].some((view) => view.animate)
    if (!this.animate) {
      this.painter?.flush()
      this.syncSource()
    }
  }
  release(lease: object) {
    this.leases.delete(lease)
    if (!this.leases.size) {
      this.dispose()
      if (documents.get(this.key) === this) documents.delete(this.key)
    }
  }
  update(source: ReplySnapshot) {
    if (this.disposed || source.revision <= (this.source?.revision ?? 0)) return
    if (this.source && !source.text.startsWith(this.source.text)) this.appendOnly = false
    this.source = source
    if (source.state !== 'STREAMING') {
      this.terminal = source.revision
      this.painter?.flush()
    }
    if (source.state !== 'STREAMING' || !this.animate) this.syncSource()
    if (this.failed) {
      this.failure()
      return
    }
    this.parser?.send({
      type: 'parse',
      key: this.job,
      scope: this.scope,
      revision: source.revision,
      text: source.text,
      streaming: source.state === 'STREAMING',
    })
  }
  private syncSource() {
    const source = this.source
    if (!source || this.applied >= source.revision) return
    this.publish(
      this.state.roots.length && this.appendOnly && source.text.length >= this.appliedLength
        ? { ...this.state, tail: source.text.slice(this.appliedLength), pending: true }
        : { ...this.state, fallback: source.text, pending: true },
    )
  }
  private result(result: ReplyWorkerResult) {
    if (this.disposed || result.scope !== this.scope || result.revision <= this.applied) return
    if (result.type === 'error') {
      if (result.revision < this.terminal) return
      this.failure()
      return
    }
    if (result.revision < this.terminal) {
      if (result.baseRevision === this.applied) this.deferred = result
      else if (this.deferred?.revision === result.baseRevision)
        this.deferred = mergePatch(this.deferred, result)
      return
    }
    if (this.deferred?.revision === result.baseRevision) result = mergePatch(this.deferred, result)
    this.deferred = undefined
    if (result.baseRevision !== 0 && result.baseRevision !== this.applied) {
      const source = this.source
      if (source)
        this.parser?.send({
          type: 'parse',
          key: this.job,
          scope: this.scope,
          revision: source.revision,
          text: source.text,
          streaming: source.state === 'STREAMING',
          reset: true,
        })
      return
    }
    this.apply(result)
  }
  apply(patch: ReplyPatch) {
    if (this.disposed || patch.revision <= this.applied || patch.revision < this.terminal) return
    const first = this.applied === 0
    const reset = patch.baseRevision === 0 && !first
    this.applied = patch.revision
    this.appliedLength = patch.sourceLength
    const incoming = reset ? new Set(patch.nodes.map((node) => node.id)) : undefined
    const removed = incoming
      ? [...this.nodes.keys()].filter((id) => !incoming.has(id))
      : patch.removed
    const changed = [...removed]
    removed.forEach((id) => {
      this.nodes.delete(id)
      this.rendered.delete(id)
    })
    patch.nodes.forEach((node) => {
      const previous = this.nodes.get(node.id)
      this.nodes.set(node.id, node)
      if (
        !previous ||
        (previous.revision !== node.revision && (!reset || semantic(previous) !== semantic(node)))
      ) {
        this.rendered.set(node.id, node)
        changed.push(node.id)
      }
    })
    if (patch.texts) this.texts = patch.texts
    this.painter?.push(patch.plain, first || !this.animate || this.source?.state !== 'STREAMING')
    if (!this.painter) this.cursor = patch.plain.length
    patch.nodes.forEach((node) => {
      if (node.kind === 'text') this.updateBinding(node.id)
    })
    for (const id of changed) this.listeners.get(id)?.forEach((fn) => fn())
    this.publish({ roots: patch.roots ?? this.state.roots, pending: false })
    this.progress()
  }
  private progress() {
    new Set([...this.leases.values()].map((view) => view.progress)).forEach((fn) => fn?.())
  }
  private paint(next: number) {
    const before = this.cursor
    this.cursor = next
    if (next < before) {
      this.bindings.forEach((_, id) => this.updateBinding(id))
    } else {
      let low = 0,
        high = this.texts.length
      while (low < high) {
        const middle = (low + high) >>> 1
        if ((this.nodes.get(this.texts[middle])?.end ?? 0) < before) low = middle + 1
        else high = middle
      }
      for (let i = low; i < this.texts.length; i++) {
        const node = this.nodes.get(this.texts[i])
        if (!node || node.start > next) break
        this.updateBinding(node.id)
      }
    }
    this.waiting.forEach((id, element) => {
      if ((this.nodes.get(id)?.start ?? 0) <= this.cursor) {
        element.hidden = false
        this.waiting.delete(element)
      }
    })
    this.progress()
  }
  shown(node: ReplyNode) {
    const latest = this.nodes.get(node.id) ?? node
    return latest.value.slice(0, Math.max(0, this.cursor - latest.start))
  }
  private updateBinding(id: string) {
    const node = this.nodes.get(id)
    if (node) this.bindings.get(id)?.forEach((element) => writeText(element, this.shown(node)))
  }
  bindText(id: string, element: HTMLElement) {
    let bindings = this.bindings.get(id)
    if (!bindings) {
      bindings = new Set()
      this.bindings.set(id, bindings)
    }
    bindings.add(element)
    this.updateBinding(id)
    return () => {
      bindings.delete(element)
      if (!bindings.size) this.bindings.delete(id)
    }
  }
  bindElement(id: string, element: HTMLElement) {
    element.hidden = (this.nodes.get(id)?.start ?? 0) > this.cursor
    if (element.hidden) this.waiting.set(element, id)
    return () => {
      this.waiting.delete(element)
    }
  }
  private failure() {
    if (this.disposed) return
    if (
      this.source &&
      this.source.state !== 'STREAMING' &&
      this.applied >= this.source.revision &&
      this.state.fallback === undefined
    )
      return
    this.failed = true
    this.painter?.flush()
    const source = this.source
    this.publish({ roots: [], fallback: source?.text ?? '', pending: false })
    if (source && source.state !== 'STREAMING') {
      const revision = source.revision
      if (this.fallbackRevision === revision) return
      this.fallbackRevision = revision
      void import('./replyMarkdownParser')
        .then(({ createReplyParser }) => {
          if (this.disposed || this.source?.revision !== revision) return
          try {
            this.apply(
              createReplyParser().parse({
                type: 'parse',
                key: this.job,
                scope: this.scope,
                revision,
                text: source.text,
                streaming: false,
              }),
            )
          } catch {
            /* Keep the readable plain response if the final fallback also fails. */
          }
        })
        .catch(() => {
          /* Plain text remains available. */
        })
    }
  }
  dispose() {
    this.disposed = true
    this.parser?.dispose()
    this.parser = undefined
    this.painter?.dispose()
    this.painter = undefined
    this.bindings.clear()
    this.waiting.clear()
  }
}
