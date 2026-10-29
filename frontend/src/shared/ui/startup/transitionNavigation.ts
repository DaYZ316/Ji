import { createStartupProgress } from './startupProgress'
import { createStartupScreen } from './startupScreen'
import { watchStartupAssets } from './startupAssets'

let progress: ReturnType<typeof createStartupProgress> | undefined
let active: Promise<void> | undefined
const listeners = new Set<() => void>()

export function subscribeNavigationTransition(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getNavigationProgress() {
  return progress
}

export function transitionNavigation(navigate: () => void | Promise<void>) {
  if (active) return active
  const next = createStartupProgress(['navigation', 'assets'])
  const screen = createStartupScreen(next)
  const cleanupAssets = watchStartupAssets(next)
  progress = next
  listeners.forEach((listener) => listener())
  active = (async () => {
    try {
      // Paint the loading screen before replacing the current content.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      await navigate()
      // Let the destination register its data and render tasks, including same-path navigation.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      next.report('navigation', true)
      await screen.finished
    } finally {
      cleanupAssets?.()
      screen.dispose()
      progress = undefined
      active = undefined
      listeners.forEach((listener) => listener())
    }
  })()
  return active
}
