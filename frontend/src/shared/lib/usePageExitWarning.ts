import { useEffect, useSyncExternalStore } from 'react'

export interface PageExitRequest {
  open: boolean
  message: string
  href: string
}

let currentRequest: PageExitRequest = {
  open: false,
  message: '',
  href: '',
}
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return currentRequest
}

export function requestPageExitConfirmation(message: string, href: string) {
  currentRequest = { open: true, message, href }
  emit()
}

export function clearPageExitConfirmation() {
  if (!currentRequest.open) return
  currentRequest = { ...currentRequest, open: false }
  emit()
}

export function usePageExitConfirmation() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function usePageExitWarning(dirty: boolean, message: string) {
  useEffect(() => {
    if (!dirty) return
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    const navigate = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      )
        return
      const url = new URL(anchor.href)
      if (
        url.origin === location.origin &&
        url.pathname === location.pathname &&
        url.search === location.search
      )
        return
      event.preventDefault()
      event.stopPropagation()
      requestPageExitConfirmation(message, anchor.href)
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', navigate, true)
    return () => {
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('click', navigate, true)
    }
  }, [dirty, message])
}
