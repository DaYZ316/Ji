import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'

const maskedSelector = '[data-startup], [data-route-transition], [data-theme-transition]'
const defaultMargin = '0px 0px -8% 0px'

type ObserverBucket = {
  observer: IntersectionObserver
  waiters: Map<Element, (entry: IntersectionObserverEntry) => void>
}

const buckets = new Map<string, ObserverBucket>()

function getBucket(rootMargin: string): ObserverBucket {
  let bucket = buckets.get(rootMargin)
  if (!bucket) {
    const waiters = new Map<Element, (entry: IntersectionObserverEntry) => void>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const waiter = waiters.get(entry.target)
          if (!waiter) continue
          waiter(entry)
        }
      },
      { threshold: 0, rootMargin },
    )
    bucket = { observer, waiters }
    buckets.set(rootMargin, bucket)
  }
  return bucket
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function observeHomeReveal(node: HTMLElement, rootMargin: string, onReveal: () => void) {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    onReveal()
    return
  }

  const root = document.documentElement
  const bucket = getBucket(rootMargin)
  let visible = false
  let done = false
  let pendingMask: MutationObserver | undefined

  const masked = () => root.matches(maskedSelector)
  const finish = () => {
    if (done) return
    done = true
    bucket.waiters.delete(node)
    bucket.observer.unobserve(node)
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
  bucket.waiters.set(node, (entry) => {
    // Also reveal immediately if the user jumped past this element (e.g., via anchor hash or restored scroll).
    visible = entry.isIntersecting || entry.boundingClientRect.bottom <= 0
    if (masked()) waitForMask()
    settle()
  })
  bucket.observer.observe(node)

  return () => {
    done = true
    bucket.waiters.delete(node)
    bucket.observer.unobserve(node)
    pendingMask?.disconnect()
    node.removeEventListener('focusin', focus)
  }
}

/**
 * Observes a landing-page block once as it enters the comfortable reading zone after startup and
 * page transitions finish (resetting on locale changes), while falling back immediately under
 * reduced motion or keyboard focus.
 */
export function useHomeReveal<T extends HTMLElement>(options?: { margin?: string }) {
  const margin = options?.margin ?? defaultMargin
  useTranslation('home')
  const locale = getLocale()
  const [state, setState] = useState(() => ({
    locale,
    revealed: prefersReducedMotion() || typeof IntersectionObserver === 'undefined',
  }))

  if (state.locale !== locale) {
    setState({
      locale,
      revealed: prefersReducedMotion() || typeof IntersectionObserver === 'undefined',
    })
  }

  const ref = useCallback(
    (node: T | null) => {
      if (!node) return
      return observeHomeReveal(node, margin, () =>
        setState((current) =>
          current.locale === locale && !current.revealed ? { locale, revealed: true } : current,
        ),
      )
    },
    [margin, locale],
  )

  return { ref, revealed: state.locale === locale && state.revealed }
}
