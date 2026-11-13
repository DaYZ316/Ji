import chinese from './locales/zh-CN'
import english from './locales/en'
import { readLocale } from '@/shared/i18n/locale'
import logo from './StartupLogo.svg?raw'
import styles from './StartupScreen.module.css'
import { startupProgress } from './startupProgress'

// Match themeTransition.ts: cubic-bezier(.22,1,.35,1), then the 18% / 12% keyframe.
function themeRevealProgress(progress: number) {
  if (progress === 0 || progress === 1) return progress
  let low = 0
  let high = 1
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2
    const x = 3 * (1 - t) ** 2 * t * 0.22 + 3 * (1 - t) * t * t * 0.35 + t ** 3
    if (x < progress) low = t
    else high = t
  }
  const eased = 1 - (1 - (low + high) / 2) ** 3
  return eased < 0.18 ? (eased * 0.12) / 0.18 : 0.12 + ((eased - 0.18) * 0.88) / 0.82
}

export function createStartupScreen(progress = startupProgress) {
  const locale = readLocale()
  const text = locale === 'en' ? english : chinese
  let finish: () => void = () => {}
  const finished = new Promise<void>((resolve) => {
    finish = resolve
  })
  // Apply the saved theme before the larger application module is downloaded.
  let theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  try {
    const saved = localStorage.getItem('ji.theme')
    if (saved === 'dark' || saved === 'light') theme = saved
  } catch {
    /* The system theme remains available without storage. */
  }
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.startup = ''
  const root = document.getElementById('root')!
  const previousFocus = document.activeElement
  const previousInert = root.inert
  root.inert = true
  const screen = document.createElement('div')
  screen.className = styles.screen
  screen.lang = locale
  screen.setAttribute('role', 'progressbar')
  screen.setAttribute('aria-label', text.loading)
  screen.setAttribute('aria-valuemin', '0')
  screen.setAttribute('aria-valuemax', '100')
  screen.innerHTML = `<div class="${styles.logo}">${logo}</div>`
  document.body.append(screen)
  const fill = screen.querySelector<SVGRectElement>('[data-startup-fill]')!
  const dot = screen.querySelector<SVGPathElement>('[data-startup-dot]')!
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let shown = 0
  let target = 0
  let readyFrames = 0
  let settled = false
  let stopped = false
  let filledAt: number | undefined
  let expansionAt: number | undefined
  let frame = 0
  let previousTime: number | undefined
  let announced = -1
  let origin = { x: 0, y: 0, radius: 0 }

  function dispose() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    unsubscribe()
    progress.close()
    screen.remove()
    root.inert = previousInert
    delete document.documentElement.dataset.startup
    if (previousFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true })
    }
    finish()
  }

  const unsubscribe = progress.subscribe(() => {
    readyFrames = 0
    target = Math.max(target, Math.min(0.96, progress.snapshot().progress))
  })

  function tick(now: number) {
    if (stopped) return
    const delta = Math.min(64, previousTime === undefined ? 0 : now - previousTime)
    previousTime = now
    if (!settled) {
      readyFrames = progress.snapshot().ready ? readyFrames + 1 : 0
      // Let redirects and dependent page effects register before sealing startup.
      if (readyFrames >= 2) {
        settled = true
        target = 1
        progress.close()
      }
    }
    shown = motion.matches ? target : shown + (target - shown) * (1 - Math.exp(-delta / 110))
    if (Math.abs(target - shown) < 0.001) shown = target
    fill.setAttribute('y', String(951 - 657 * shown))
    const percentage = Math.floor(shown * 100)
    if (percentage !== announced) {
      screen.setAttribute('aria-valuenow', String(percentage))
      announced = percentage
    }
    if (settled && shown === 1) {
      if (motion.matches) {
        dispose()
        return
      }
      filledAt ??= now
      const bloom = Math.min(1, (now - filledAt) / 140)
      screen.style.setProperty('--startup-dot-scale', String(1 + 0.12 * bloom * bloom))
      if (bloom === 1 && expansionAt === undefined) {
        const bounds = dot.getBoundingClientRect()
        origin = {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
          radius: bounds.width / 2,
        }
        screen.style.setProperty('--startup-x', `${origin.x}px`)
        screen.style.setProperty('--startup-y', `${origin.y}px`)
        screen.dataset.expanding = ''
        expansionAt = now
      }
    }
    if (expansionAt !== undefined) {
      const elapsedMs = now - expansionAt
      const expansion = Math.min(1, elapsedMs / 720)
      const opening = Math.max(0, Math.min(1, (elapsedMs - 180) / 660))
      const expansionEased = themeRevealProgress(expansion)
      const openingEased = themeRevealProgress(opening)
      // Reveal the page shortly after expansion starts, while the orange edge is still moving out.
      const radius =
        Math.hypot(
          Math.max(origin.x, window.innerWidth - origin.x),
          Math.max(origin.y, window.innerHeight - origin.y),
        ) + 4
      screen.style.setProperty(
        '--startup-radius',
        `${origin.radius + (radius - origin.radius) * expansionEased}px`,
      )
      screen.style.setProperty('--startup-reveal-radius', `${radius * openingEased}px`)
      if (elapsedMs >= 180) screen.dataset.revealing = ''
      if (opening === 1) {
        dispose()
        return
      }
    }
    frame = requestAnimationFrame(tick)
  }

  frame = requestAnimationFrame(tick)
  return {
    finished,
    dispose,
    fail() {
      if (stopped) return
      cancelAnimationFrame(frame)
      unsubscribe()
      progress.close()
      screen.setAttribute('role', 'alert')
      for (const attribute of ['aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow'])
        screen.removeAttribute(attribute)
      const message = document.createElement('p')
      message.className = styles.failureMessage
      message.textContent = text.failed
      const reload = document.createElement('button')
      reload.className = styles.reload
      reload.textContent = text.reload
      reload.addEventListener('click', () => window.location.reload(), { once: true })
      screen.append(message, reload)
    },
  }
}
