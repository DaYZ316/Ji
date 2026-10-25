import { flushSync } from 'react-dom'
import styles from './themeTransition.module.css'

let transitioning = false

export function transitionTheme(update: () => void, origin?: HTMLElement) {
  if (transitioning) return
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !document.startViewTransition
  ) {
    update()
    return
  }

  const root = document.documentElement
  const rect = origin?.getBoundingClientRect()
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2
  const radius = Math.ceil(
    Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 8,
  )
  const duration = 720
  const animations: Animation[] = []
  const ring = document.createElement('div')
  const spark = document.createElement('div')
  ring.className = styles.ring
  spark.className = styles.spark
  for (const effect of [ring, spark]) {
    effect.setAttribute('aria-hidden', 'true')
    effect.style.setProperty('--theme-origin-x', `${x}px`)
    effect.style.setProperty('--theme-origin-y', `${y}px`)
  }

  transitioning = true
  root.setAttribute('data-theme-transition', '')
  let applied = false
  const apply = () => {
    if (applied) return
    applied = true
    flushSync(update)
    // Capture the target palette, rather than an in-progress control color transition.
    for (const animation of document.getAnimations()) {
      if (
        animation instanceof CSSTransition &&
        /color|fill|stroke/.test(animation.transitionProperty)
      )
        animation.finish()
    }
  }
  const cleanup = () => {
    for (const animation of animations) {
      animation.cancel()
      animation.effect = null
    }
    animations.length = 0
    ring.remove()
    spark.remove()
    root.removeAttribute('data-theme-transition')
    transitioning = false
  }

  try {
    const transition = document.startViewTransition(() => {
      apply()
      document.body.append(ring, spark)
    })
    transition.ready
      .then(() => {
        animations.push(
          root.animate(
            [
              { clipPath: `circle(0px at ${x}px ${y}px)`, offset: 0 },
              { clipPath: `circle(${radius * 0.12}px at ${x}px ${y}px)`, offset: 0.18 },
              { clipPath: `circle(${radius}px at ${x}px ${y}px)`, offset: 1 },
            ],
            {
              duration,
              easing: 'cubic-bezier(.22,1,.35,1)',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(root)',
            },
          ),
        )
        animations.push(
          root.animate(
            [
              { transform: 'scale(.45)', opacity: 0, offset: 0 },
              { transform: 'scale(1.25)', opacity: 1, offset: 0.14 },
              { transform: `scale(${(radius * 2) / 44})`, opacity: 0, offset: 1 },
            ],
            {
              duration: duration * 0.91,
              easing: 'cubic-bezier(.18,.81,.22,1)',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(ji-theme-ring)',
            },
          ),
        )
        animations.push(
          root.animate(
            [
              { transform: 'scale(.6)', opacity: 0 },
              { transform: 'scale(2.5)', opacity: 0.94, offset: 0.25 },
              { transform: 'scale(.6)', opacity: 0 },
            ],
            {
              duration: duration * 0.48,
              easing: 'ease-out',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(ji-theme-spark)',
            },
          ),
        )
      })
      .catch(() => transition.skipTransition())
    transition.finished.then(cleanup, cleanup)
  } catch {
    apply()
    cleanup()
  }
}
