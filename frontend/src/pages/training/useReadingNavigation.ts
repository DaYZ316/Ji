import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Plan } from './api'

export type ReadingMode = 'all' | 'focus'
type ReadingJump = { id: string }

function setRulerProgress(
  desktopRef: RefObject<HTMLElement | null>,
  mobileRef: RefObject<HTMLElement | null>,
  ratio: number,
) {
  const clamped = String(Math.min(1, Math.max(0, ratio)))
  desktopRef.current?.style.setProperty('--reading-progress', clamped)
  mobileRef.current?.style.setProperty('--reading-progress', clamped)
}

function revealVertical(scroller: HTMLElement, item: HTMLElement) {
  const bounds = scroller.getBoundingClientRect()
  if (!bounds.height) return
  const rect = item.getBoundingClientRect()
  if (rect.top < bounds.top + 8) scroller.scrollTop += rect.top - bounds.top - 8
  else if (rect.bottom > bounds.bottom - 8) scroller.scrollTop += rect.bottom - bounds.bottom + 8
}

function revealHorizontal(scroller: HTMLElement, item: HTMLElement, smooth: boolean) {
  const bounds = scroller.getBoundingClientRect()
  if (!bounds.width) return
  const rect = item.getBoundingClientRect()
  const margin = 12
  if (rect.left >= bounds.left + margin && rect.right <= bounds.right - margin) return
  const target = scroller.scrollLeft + rect.left - bounds.left - (bounds.width - rect.width) / 2
  const maximum = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
  const clamped = Math.min(maximum, Math.max(0, target))
  scroller.scrollTo({ left: clamped, behavior: smooth ? 'smooth' : 'instant' })
}

export function useReadingNavigation(plan: Plan, mode: ReadingMode, focusedSectionId?: string) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const contentsRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const mobileRailRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const mobileProgressRef = useRef<HTMLDivElement>(null)
  const [scrollSection, setScrollSection] = useState('plan-reading-overview')
  const [jump, setJump] = useState<ReadingJump>()
  const requestedRef = useRef<ReadingJump | undefined>(undefined)
  const initialHashAppliedRef = useRef(false)
  const lastRevealedIdRef = useRef('')

  const activeSection =
    mode === 'focus' ? (focusedSectionId ?? 'plan-reading-overview') : scrollSection

  const thumbRef = useReadingThumb(trackRef, activeSection, plan, mode)

  const selectSection = useCallback(
    (id: string) => {
      if (mode !== 'all') return
      const section = document.getElementById(id)
      if (!section || !bodyRef.current?.contains(section)) return
      const next = { id }
      requestedRef.current = next
      setScrollSection(id)
      setJump(next)
    },
    [mode],
  )

  useEffect(() => {
    initialHashAppliedRef.current = false
  }, [plan.id])

  useEffect(() => {
    if (mode !== 'all') return
    if (initialHashAppliedRef.current) return
    initialHashAppliedRef.current = true
    const rawHash = window.location.hash.slice(1)
    if (!rawHash) return
    const targetId = decodeURIComponent(rawHash)
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(targetId)
      if (target && bodyRef.current?.contains(target)) {
        selectSection(targetId)
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [mode, plan.id, selectSection])

  useEffect(() => {
    if (mode !== 'all') return
    const root = bodyRef.current
    const navigation = contentsRef.current
    const directory = trackRef.current
    if (!root || !navigation || !directory) return
    const sections = [...root.querySelectorAll<HTMLElement>('[data-reading-section]')]
    if (!sections.length) return
    let frame: number | undefined
    let activeId: string | undefined

    const update = () => {
      frame = undefined
      const firstMargin = Number.parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0
      const readingLine = Math.min(
        window.innerHeight * 0.45,
        Math.max(Math.min(140, window.innerHeight * 0.22), firstMargin + 28),
      )
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = maxScroll > 0 ? window.scrollY / maxScroll : 1
      setRulerProgress(progressRef, mobileProgressRef, ratio)

      let current = sections.find((section) => section.id === requestedRef.current?.id)
      if (!current) {
        current = sections[0]
        for (const section of sections) {
          if (section.getBoundingClientRect().top > readingLine) break
          current = section
        }
        const last = sections.at(-1)
        if (
          last &&
          maxScroll > 0 &&
          window.scrollY >= maxScroll - 2 &&
          last.getBoundingClientRect().top < window.innerHeight
        ) {
          current = last
        }
      }
      if (!current) return
      const nextId = current.id
      if (nextId !== activeId) {
        activeId = nextId
        setScrollSection(nextId)
      }
    }

    const schedule = () => {
      if (frame === undefined) frame = window.requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    sections.forEach((section) => observer.observe(section))
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('hashchange', schedule)
    schedule()
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('hashchange', schedule)
    }
  }, [plan, mode, jump])

  useEffect(() => {
    if (mode !== 'focus') return
    const total = plan.exercises.length
    if (!total || activeSection === 'plan-reading-overview') {
      setRulerProgress(progressRef, mobileProgressRef, 0)
      return
    }
    const index = plan.exercises.findIndex(
      (exercise) => 'plan-reading-' + exercise.id === activeSection,
    )
    setRulerProgress(progressRef, mobileProgressRef, index >= 0 ? (index + 1) / total : 0)
  }, [mode, plan.exercises, activeSection])

  useEffect(() => {
    const navigation = contentsRef.current
    const mobileRail = mobileRailRef.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const changed = lastRevealedIdRef.current !== activeSection
    lastRevealedIdRef.current = activeSection
    if (navigation) {
      const target = [...navigation.querySelectorAll<HTMLElement>('[data-reading-target]')].find(
        (item) => item.dataset.readingTarget === activeSection,
      )
      if (target) revealVertical(navigation, target)
    }
    if (mobileRail && changed) {
      const pill = [...mobileRail.querySelectorAll<HTMLElement>('[data-reading-target]')].find(
        (item) => item.dataset.readingTarget === activeSection,
      )
      if (pill) revealHorizontal(mobileRail, pill, !reduced)
    }
  }, [activeSection, mode, plan])

  useEffect(() => {
    if (!jump || mode !== 'all') return
    const section = document.getElementById(jump.id)
    if (!section || !bodyRef.current?.contains(section)) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let completed = false
    let scrolling = false
    let startedAt = 0
    let goal = 0
    const position = () => {
      const margin = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0
      const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      return Math.min(
        maximum,
        Math.max(0, section.getBoundingClientRect().top + window.scrollY - margin),
      )
    }
    const finish = (interrupted = false) => {
      if (completed) return
      completed = true
      window.cancelAnimationFrame(frame)
      if (interrupted && scrolling) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
      if (requestedRef.current === jump) {
        requestedRef.current = undefined
        setJump((current) => (current === jump ? undefined : current))
      }
    }
    const tick = (time: number) => {
      if (completed) return
      if (!section.isConnected) {
        finish(true)
        return
      }
      if (!scrolling) {
        scrolling = true
        startedAt = time
        goal = position()
        window.history.replaceState(window.history.state, '', '#' + jump.id)
        window.scrollTo({ top: goal, behavior: reduced.matches ? 'instant' : 'smooth' })
      } else {
        const next = position()
        if (Math.abs(next - goal) > 2) {
          goal = next
          window.scrollTo({ top: goal, behavior: reduced.matches ? 'instant' : 'smooth' })
        }
      }
      if (Math.abs(window.scrollY - goal) < 2) finish()
      else if (time - startedAt > 4000) finish(true)
      else frame = window.requestAnimationFrame(tick)
    }
    const interrupt = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(
          event.key,
        )
      )
        return
      if (
        event.target instanceof Node &&
        (contentsRef.current?.contains(event.target) ||
          mobileRailRef.current?.contains(event.target)) &&
        !(event instanceof KeyboardEvent && event.key === 'Escape')
      )
        return
      finish(true)
    }
    const reduceMotion = () => {
      if (reduced.matches && scrolling && !completed) {
        window.scrollTo({ top: position(), behavior: 'instant' })
        finish()
      }
    }
    frame = window.requestAnimationFrame(tick)
    document.addEventListener('wheel', interrupt, { passive: true, capture: true })
    document.addEventListener('pointerdown', interrupt, true)
    document.addEventListener('keydown', interrupt, true)
    reduced.addEventListener('change', reduceMotion)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('wheel', interrupt, true)
      document.removeEventListener('pointerdown', interrupt, true)
      document.removeEventListener('keydown', interrupt, true)
      reduced.removeEventListener('change', reduceMotion)
      if (!completed && scrolling) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
      if (requestedRef.current === jump) requestedRef.current = undefined
    }
  }, [jump, mode])

  return {
    bodyRef,
    contentsRef,
    trackRef,
    thumbRef,
    mobileRailRef,
    progressRef,
    mobileProgressRef,
    activeSection,
    selectSection,
  }
}

function useReadingThumb(
  trackRef: RefObject<HTMLDivElement | null>,
  activeSection: string,
  plan: Plan,
  mode: ReadingMode,
) {
  const thumbRef = useRef<HTMLSpanElement>(null)
  const animationRef = useRef<Animation | null>(null)
  const targetKeyRef = useRef('')

  useLayoutEffect(() => {
    const node = trackRef.current
    const indicator = thumbRef.current
    const selected = node?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!node || !indicator || !selected) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stop = () => {
      animationRef.current?.cancel()
      animationRef.current = null
      delete node.dataset.moving
    }
    const place = (animate: boolean) => {
      const bounds = node.getBoundingClientRect()
      const position = selected.getBoundingClientRect()
      if (!bounds.width || !position.width) {
        stop()
        targetKeyRef.current = ''
        delete indicator.dataset.ready
        return
      }
      const target = {
        x: position.left - bounds.left + node.scrollLeft,
        y: position.top - bounds.top + node.scrollTop,
        width: position.width,
        height: position.height,
      }
      const key = Object.values(target).join(',')
      if (key === targetKeyRef.current) return
      const ready = indicator.dataset.ready !== undefined
      const current = indicator.getBoundingClientRect()
      const start = {
        x: current.left - bounds.left + node.scrollLeft,
        y: current.top - bounds.top + node.scrollTop,
        width: current.width,
        height: current.height,
      }
      const startClip = getComputedStyle(indicator).clipPath
      const tokens = getComputedStyle(node)
      const milliseconds = (property: string) => {
        const value = tokens.getPropertyValue(property).trim()
        return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
      }
      stop()
      for (const [property, value] of Object.entries(target))
        indicator.style.setProperty('--reading-thumb-' + property, value + 'px')
      indicator.dataset.ready = ''
      targetKeyRef.current = key
      if (!animate || !ready || reduced.matches || typeof indicator.animate !== 'function') return
      const full = 'inset(0 round 999px)'
      const line = 'inset(0 calc(100% - 4px) 0 0 round 4px)'
      const frame = (box: typeof target, clipPath: string, offset: number) => ({
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width + 'px',
        height: box.height + 'px',
        clipPath,
        offset,
      })
      let motion: Animation
      try {
        motion = indicator.animate(
          [
            frame(start, startClip === 'none' ? full : startClip, 0),
            frame(start, line, 0.33),
            frame(target, line, 0.67),
            frame(target, full, 1),
          ],
          {
            duration: milliseconds('--motion-resize') + milliseconds('--motion-move'),
            easing: tokens.getPropertyValue('--ease-out').trim(),
          },
        )
      } catch {
        return
      }
      animationRef.current = motion
      node.dataset.moving = ''
      motion.onfinish = () => {
        if (animationRef.current === motion) stop()
      }
    }
    place(true)
    const observer = new ResizeObserver(() => place(false))
    observer.observe(node)
    node.querySelectorAll('[data-reading-target]').forEach((item) => observer.observe(item))
    reduced.addEventListener('change', stop)
    return () => {
      observer.disconnect()
      reduced.removeEventListener('change', stop)
    }
  }, [trackRef, activeSection, plan, mode])

  useEffect(() => {
    const node = trackRef.current
    return () => {
      animationRef.current?.cancel()
      animationRef.current = null
      if (node) delete node.dataset.moving
    }
  }, [trackRef])

  return thumbRef
}
