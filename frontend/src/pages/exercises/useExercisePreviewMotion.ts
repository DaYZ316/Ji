import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useExercisePreviewMotion(selected: string) {
  const card = useRef<HTMLElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [presence, setPresence] = useState({ selected, id: selected })
  if (presence.selected !== selected) {
    setPresence({ selected, id: selected || presence.id })
  }

  useLayoutEffect(() => {
    if (selected) scroll.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [selected])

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

  return { card, scroll, id: selected || presence.id }
}
