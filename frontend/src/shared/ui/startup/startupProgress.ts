// Only the first document initialization participates; later requests stay local.
export function createStartupProgress(
  required = ['application', 'session', 'currentUser', 'route', 'assets'],
) {
  const tasks = new Map(required.map((key) => [key, { ready: false, owner: Symbol() }]))
  const listeners = new Set<() => void>()
  let closed = false
  function publish() {
    listeners.forEach((listener) => listener())
  }
  return {
    report(key: string, ready: boolean) {
      if (closed) return () => {}
      // Each effect owns its report, including StrictMode's replacement effect.
      const owner = Symbol()
      tasks.set(key, { ready, owner })
      publish()
      return () => {
        if (closed || tasks.get(key)?.owner !== owner) return
        if (required.includes(key)) tasks.set(key, { ready: false, owner })
        else tasks.delete(key)
        publish()
      }
    },
    snapshot(exclude?: string) {
      if (closed) return { progress: 1, ready: true }
      const included = [...tasks].filter(([key]) => key !== exclude)
      const completed = included.filter(([, task]) => task.ready).length
      return { progress: completed / included.length, ready: completed === included.length }
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    close() {
      closed = true
      listeners.clear()
      tasks.clear()
    },
    isClosed: () => closed,
  }
}

export const startupProgress = createStartupProgress()
