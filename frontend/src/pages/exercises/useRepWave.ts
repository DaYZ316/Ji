import { type RefObject, useEffect } from 'react'

const beat = 70
const lead = 240
const hold = 640

/**
 * The page's signature motion: when a fresh result set scrolls into view, each card performs one
 * rep in turn (start pose, end pose, back to start), like a class moving together on the count.
 */
export function useRepWave(list: RefObject<HTMLElement | null>, waveKey: string) {
  useEffect(() => {
    const root = list.current
    if (!waveKey || !root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timers = new Set<number>()
    const listeners = new AbortController()
    const later = (work: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        work()
      }, delay)
      timers.add(timer)
    }
    const rep = (card: HTMLElement) => {
      // A hovered or focused card is already looping on its own.
      if (document.hidden || card.matches(':hover, :focus-within')) return
      card.dataset.rep = 'true'
      card.dataset.frame = '1'
      later(() => {
        card.dataset.frame = '0'
        delete card.dataset.rep
      }, hold)
    }
    const whenReady = (card: HTMLElement, delay: number) => {
      const end = card.querySelector<HTMLImageElement>('img[data-frame-image]')
      if (!end) return
      if (end.complete && end.naturalWidth > 0) later(() => rep(card), delay)
      else
        end.addEventListener('load', () => later(() => rep(card), delay), {
          once: true,
          signal: listeners.signal,
        })
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const arrived = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
          )
        arrived.forEach((card, index) => {
          observer.unobserve(card)
          whenReady(card, lead + index * beat)
        })
      },
      { threshold: 0.5 },
    )
    for (const card of root.querySelectorAll<HTMLElement>('[data-rep-card]')) observer.observe(card)
    return () => {
      observer.disconnect()
      listeners.abort()
      for (const timer of timers) window.clearTimeout(timer)
      for (const card of root.querySelectorAll<HTMLElement>('[data-rep-card]')) {
        card.dataset.frame = '0'
        delete card.dataset.rep
      }
    }
  }, [list, waveKey])
}
