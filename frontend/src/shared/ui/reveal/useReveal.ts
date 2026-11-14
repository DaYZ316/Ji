import { useCallback } from 'react'
import styles from './Reveal.module.css'

const maskedSelector = '[data-startup], [data-route-transition], [data-theme-transition]'

const waiters = new Map<Element, () => void>()
let observer: IntersectionObserver | undefined

function sharedObserver() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const waiter = waiters.get(entry.target)
        if (!waiter) continue
        waiters.delete(entry.target)
        observer?.unobserve(entry.target)
        waiter()
      }
    },
    { threshold: 0 },
  )
  return observer
}

function reveal(node: HTMLElement, fade: boolean) {
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof IntersectionObserver === 'undefined'
  ) {
    node.setAttribute('data-revealed', '')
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
    node.setAttribute('data-revealed', '')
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

  node.dataset.revealKind = fade ? 'fade' : 'rise'
  node.classList.add(styles.reveal)
  node.addEventListener('focusin', focus)
  waiters.set(node, () => {
    visible = true
    if (masked()) waitForMask()
    else finish()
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

/** Reveals an existing element on its first visible frame without adding a wrapper. */
export function useReveal<T extends HTMLElement>(fade = false) {
  return useCallback((node: T | null) => (node ? reveal(node, fade) : undefined), [fade])
}
