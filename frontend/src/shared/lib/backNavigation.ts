import type { MouseEvent } from 'react'
import { useNavigate } from 'react-router'

export function canGoBack(): boolean {
  if (typeof window === 'undefined') return false
  const state = window.history.state as { idx?: unknown } | null
  return typeof state?.idx === 'number' && state.idx > 0
}

export interface BackClickOptions {
  enabled?: boolean
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export function useBackClick(options?: BackClickOptions) {
  const navigate = useNavigate()
  const enabled = options?.enabled !== false
  const onClick = options?.onClick

  return (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (
      !enabled ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    if (!canGoBack()) return
    event.preventDefault()
    void navigate(-1)
  }
}
