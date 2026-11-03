import { useEffect, useRef, useState } from 'react'

export function useExercisePreviewMotion(selected: string) {
  const card = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [presence, setPresence] = useState({ selected, id: selected })
  if (presence.selected !== selected) {
    setPresence({ selected, id: selected || presence.id })
  }

  useEffect(() => {
    const element = card.current
    const body = content.current
    if (!element || !body) return
    const measure = () => {
      element.style.setProperty('--exercise-preview-content-height', `${body.offsetHeight}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    return () => {
      observer.disconnect()
      element.style.removeProperty('--exercise-preview-content-height')
    }
  }, [])

  useEffect(() => {
    if (selected || !presence.id) return
    const element = card.current
    if (!element) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const desktop = window.matchMedia('(min-width: 1024px)')
    const finish = () => {
      setPresence((current) => (current.selected ? current : { ...current, id: '' }))
    }
    const durations = getComputedStyle(element)
      .transitionDuration.split(',')
      .map((value) => {
        const duration = Number.parseFloat(value)
        return Number.isFinite(duration) ? duration * (value.trim().endsWith('ms') ? 1 : 1000) : 0
      })
    const delay = reduced.matches || !desktop.matches ? 0 : Math.max(0, ...durations)
    const timer = window.setTimeout(finish, delay)
    const onPreferenceChange = () => {
      if (reduced.matches || !desktop.matches) {
        window.clearTimeout(timer)
        finish()
      }
    }
    reduced.addEventListener('change', onPreferenceChange)
    desktop.addEventListener('change', onPreferenceChange)
    return () => {
      window.clearTimeout(timer)
      reduced.removeEventListener('change', onPreferenceChange)
      desktop.removeEventListener('change', onPreferenceChange)
    }
  }, [selected, presence.id])

  return { card, content, id: selected || presence.id }
}
