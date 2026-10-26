import { createStartupProgress } from './startupProgress'
import { createStartupScreen } from './startupScreen'
import { watchStartupAssets } from './startupAssets'

let active: Promise<void> | undefined

export function transitionLanguage(update: () => Promise<void>) {
  if (active) return active
  const progress = createStartupProgress(['language', 'assets'])
  const screen = createStartupScreen(progress)
  const cleanupAssets = watchStartupAssets(progress)
  active = (async () => {
    try {
      // Give the overlay a frame before React changes the language underneath it.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      await update()
      progress.report('language', true)
      await screen.finished
    } catch (error) {
      console.error('Could not complete language transition', error)
      screen.dispose()
    } finally {
      cleanupAssets?.()
      active = undefined
    }
  })()
  return active
}
