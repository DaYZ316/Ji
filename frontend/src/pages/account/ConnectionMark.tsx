import { usePreferences } from '@/shared/lib/preferences'
import styles from './ConnectionMark.module.css'

/** Endpoints that point at the user's own machine or local network, not at a provider site. */
function isLocalEndpoint(baseUrl: string) {
  let host: string
  try {
    host = new URL(baseUrl).hostname.toLowerCase()
  } catch {
    return false
  }
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    host === 'host.docker.internal' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.lan') ||
    host.endsWith('.internal')
  )
}

/** First Latin letter or digit in the name, so mixed Chinese names still read as a Latin initial. */
function markLetter(name: string) {
  const latin = name.match(/[A-Za-z0-9]/)
  return latin ? latin[0].toUpperCase() : (Array.from(name.trim())[0] ?? '?')
}

/**
 * Provider identity for one source: the logo extracted from the endpoint at save time, the
 * built-in brand, a glyph for local endpoints, or the name initial. Decorative next to the
 * visible connection name.
 */
export function ConnectionMark({
  name,
  baseUrl,
  icon,
  builtin = false,
  active = false,
}: {
  name: string
  baseUrl: string
  icon?: string | null
  builtin?: boolean
  active?: boolean
}) {
  const { theme } = usePreferences()
  const local = !builtin && !icon && isLocalEndpoint(baseUrl)
  const kind = icon ? 'custom' : builtin ? 'builtin' : local ? 'local' : 'letter'
  return (
    <span
      className={styles.mark}
      data-kind={kind}
      data-active={active || undefined}
      aria-hidden="true"
    >
      {icon ? (
        <img src={icon} alt="" />
      ) : builtin ? (
        <img className={styles.logo} src={`/brand/ji-logo-${theme}.svg`} alt="" />
      ) : local ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3.5" y="4.5" width="17" height="6" rx="2" />
          <rect x="3.5" y="13.5" width="17" height="6" rx="2" />
          <path d="M7 7.5h.01M7 16.5h.01" />
        </svg>
      ) : (
        <span className={styles.letter}>{markLetter(name)}</span>
      )}
    </span>
  )
}
