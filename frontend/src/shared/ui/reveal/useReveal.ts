import { useCallback, useState } from 'react'
import styles from './Reveal.module.css'

const maskedSelector = '[data-startup], [data-route-transition], [data-theme-transition]'

const waiters = new Map<Element, (visible: boolean) => void>()
let observer: IntersectionObserver | undefined

function sharedObserver() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const waiter = waiters.get(entry.target)
        if (!waiter) continue
        waiter(entry.isIntersecting)
      }
    },
    { threshold: 0 },
  )
  return observer
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function observeReveal(node: HTMLElement, onReveal: () => void) {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    onReveal()
    return
  }
  const root = document.documentElement
  let visible = false
  let done = false
  let pendingMask: MutationObserver | undefined

  const masked = () => root.matches(maskedSelector)
  const finish = () => {
    if (done) return
    done = true
    waiters.delete(node)
    observer?.unobserve(node)
    pendingMask?.disconnect()
    node.removeEventListener('focusin', focus)
    onReveal()
  }
  const settle = () => {
    if (visible && !masked()) finish()
  }
  const focus = () => finish()
  const waitForMask = () => {
    pendingMask ??= new MutationObserver(settle)
    pendingMask.observe(root, {
      attributes: true,
      attributeFilter: ['data-startup', 'data-route-transition', 'data-theme-transition'],
    })
  }

  node.addEventListener('focusin', focus)
  waiters.set(node, (intersecting) => {
    visible = intersecting
    if (masked()) waitForMask()
    settle()
  })
  sharedObserver().observe(node)

  return () => {
    done = true
    waiters.delete(node)
    observer?.unobserve(node)
    pendingMask?.disconnect()
    node.removeEventListener('focusin', focus)
  }
}

function reveal(node: HTMLElement, fade: boolean) {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    node.setAttribute('data-revealed', '')
    return
  }
  node.dataset.revealKind = fade ? 'fade' : 'rise'
  node.classList.add(styles.reveal)
  return observeReveal(node, () => node.setAttribute('data-revealed', ''))
}

/** Reveals an existing element on its first visible frame without adding a wrapper. */
export function useReveal<T extends HTMLElement>(fade = false) {
  return useCallback((node: T | null) => (node ? reveal(node, fade) : undefined), [fade])
}

/** Reports once an element enters the viewport after startup and route transitions settle. */
export function useRevealState<T extends HTMLElement>(options?: {
  reveal?: boolean
  fade?: boolean
}) {
  const applyReveal = options?.reveal ?? false
  const fade = options?.fade ?? false
  const [revealed, setRevealed] = useState(
    () => prefersReducedMotion() || typeof IntersectionObserver === 'undefined',
  )
  const ref = useCallback(
    (node: T | null) => {
      if (!node) return
      if (applyReveal) {
        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
          node.setAttribute('data-revealed', '')
          setRevealed(true)
          return
        }
        node.dataset.revealKind = fade ? 'fade' : 'rise'
        node.classList.add(styles.reveal)
        return observeReveal(node, () => {
          node.setAttribute('data-revealed', '')
          setRevealed(true)
        })
      }
      return observeReveal(node, () => setRevealed(true))
    },
    [applyReveal, fade],
  )
  return { ref, revealed }
}
