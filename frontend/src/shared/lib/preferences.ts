import { useSyncExternalStore } from 'react'
import { transitionTheme } from './themeTransition'

type Theme = 'light' | 'dark'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Preferences still work for this visit. */
  }
}

const savedTheme = read('ji.theme')
let themeOverride: Theme | null =
  savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : null
let preferences: { theme: Theme } = {
  theme: themeOverride ?? (systemTheme.matches ? 'dark' : 'light'),
}
const listeners = new Set<() => void>()

function applyFavicon() {
  const favicon = document.querySelector<HTMLLinkElement>('#favicon')
  if (favicon) favicon.href = `/brand/ji-logo-${systemTheme.matches ? 'dark' : 'light'}.svg?v=6`
}

function applyTheme() {
  document.documentElement.dataset.theme = preferences.theme
  const ground = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim()
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = ground
  })
  const shell = (window as Window & { JiShell?: { applyTheme?: (theme: string) => void } }).JiShell
  shell?.applyTheme?.(preferences.theme)
}

function publish() {
  applyTheme()
  listeners.forEach((listener) => listener())
}

function followSystem() {
  applyFavicon()
  if (themeOverride) return
  preferences = { ...preferences, theme: systemTheme.matches ? 'dark' : 'light' }
  publish()
}

export function initializeAppearance() {
  applyFavicon()
  applyTheme()
  systemTheme.addEventListener('change', followSystem)
  if (import.meta.hot)
    import.meta.hot.dispose(() => systemTheme.removeEventListener('change', followSystem))
}

export function setTheme(theme: Theme, origin?: HTMLElement) {
  if (theme === preferences.theme) return
  transitionTheme(() => {
    themeOverride = theme
    preferences = { ...preferences, theme: themeOverride }
    save('ji.theme', themeOverride)
    publish()
  }, origin)
}

export function toggleTheme(event?: { currentTarget: HTMLElement }) {
  setTheme(preferences.theme === 'dark' ? 'light' : 'dark', event?.currentTarget)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePreferences() {
  return useSyncExternalStore(subscribe, () => preferences)
}
