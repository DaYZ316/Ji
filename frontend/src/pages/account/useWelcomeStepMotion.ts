import { useEffect, useRef } from 'react'

export function useWelcomeStepMotion(stage: string, enterOnMount = false) {
  const panel = useRef<HTMLDivElement>(null)
  const animation = useRef<Animation | null>(null)
  const direction = useRef<number | null>(enterOnMount ? 1 : null)
  const moving = useRef(false)

  useEffect(() => {
    const element = panel.current
    const sign = direction.current
    direction.current = null
    if (sign !== null && animation.current) {
      animation.current.cancel()
      animation.current = null
    }
    if (
      !element ||
      sign === null ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      moving.current = false
      return
    }
    const duration = durationFor(element)
    if (typeof element.animate !== 'function' || !duration) {
      moving.current = false
      return
    }
    const entrance = element.animate(
      [
        { opacity: 0, transform: `translateX(${sign * 24}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration, easing: easingFor(element) },
    )
    animation.current = entrance
    entrance.onfinish = () => {
      animation.current = null
      moving.current = false
    }
    // Web Animations do not inherit the CSS pause used by the startup curtain.
    const root = document.documentElement
    const startup = new MutationObserver(() => {
      if (root.hasAttribute('data-startup')) return
      startup.disconnect()
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        entrance.cancel()
        animation.current = null
        moving.current = false
      } else entrance.play()
    })
    if (root.hasAttribute('data-startup')) {
      entrance.pause()
      startup.observe(root, { attributes: true, attributeFilter: ['data-startup'] })
    }
    return () => {
      startup.disconnect()
      if (animation.current !== entrance) return
      entrance.onfinish = null
      entrance.cancel()
      animation.current = null
    }
  }, [stage])

  useEffect(
    () => () => {
      if (animation.current) {
        const current = animation.current
        animation.current = null
        current.onfinish = null
        current.cancel()
      }
      if (panel.current) panel.current.inert = false
    },
    [],
  )

  async function move(sign: 1 | -1, action: () => void | Promise<void>) {
    if (moving.current) return
    const element = panel.current
    if (
      !element ||
      typeof element.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      await action()
      return
    }
    const duration = durationFor(element)
    if (!duration) {
      await action()
      return
    }
    moving.current = true
    element.inert = true
    const exit = element.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-sign * 24}px)` },
      ],
      { duration, easing: easingFor(element), fill: 'forwards' },
    )
    animation.current = exit
    await new Promise<void>((resolve) => {
      exit.onfinish = () => resolve()
      exit.oncancel = () => resolve()
    })
    if (animation.current !== exit) return
    element.inert = false
    direction.current = sign
    try {
      await action()
    } catch (error) {
      exit.cancel()
      animation.current = null
      direction.current = null
      moving.current = false
      throw error
    }
  }

  return { panel, move }
}

function durationFor(element: HTMLElement) {
  const value = getComputedStyle(element).getPropertyValue('--motion-move').trim()
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed * (value.endsWith('ms') ? 1 : 1000) : 300
}

function easingFor(element: HTMLElement) {
  return getComputedStyle(element).getPropertyValue('--ease-out').trim() || 'ease-out'
}
