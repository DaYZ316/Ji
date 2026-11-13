import {useState} from 'react'
import {usePreferences} from '@/shared/lib/preferences'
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
 * A site icon that is fully transparent, white-on-white or otherwise indistinguishable from the
 * light chip reads as an empty tile; fall back to the name initial when it has no visible pixels.
 */
function hasVisibleIcon(image: HTMLImageElement) {
  const size = 48
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return true
  try {
    context.drawImage(image, 0, 0, size, size)
    const {data} = context.getImageData(0, 0, size, size)
    let visible = 0
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] <= 24) continue
      if (data[index] > 235 && data[index + 1] > 235 && data[index + 2] > 235) continue
      visible += 1
    }
    return visible > size
  } catch {
    // An unreadable canvas must not hide an icon that may still render normally.
    return true
  }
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
                               }: {
  name: string
  baseUrl: string
  icon?: string | null
  builtin?: boolean
}) {
  const {theme} = usePreferences()
  const [blankIcon, setBlankIcon] = useState<string | null>(null)
  const showIcon = Boolean(icon) && blankIcon !== icon
  const local = !builtin && !showIcon && isLocalEndpoint(baseUrl)
  const kind = showIcon ? 'custom' : builtin ? 'builtin' : local ? 'local' : 'letter'
  return (
    <span className={styles.mark} data-kind={kind} aria-hidden="true">
      {icon && showIcon ? (
        <img
          src={icon}
          alt=""
          onError={() => setBlankIcon(icon)}
          onLoad={(event) => {
            if (!hasVisibleIcon(event.currentTarget)) setBlankIcon(icon)
          }}
        />
      ) : builtin ? (
        <img className={styles.logo} src={`/brand/ji-logo-${theme}.svg`} alt=""/>
      ) : local ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3.5" y="4.5" width="17" height="6" rx="2"/>
          <rect x="3.5" y="13.5" width="17" height="6" rx="2"/>
          <path d="M7 7.5h.01M7 16.5h.01"/>
        </svg>
      ) : (
        <span className={styles.letter}>{markLetter(name)}</span>
      )}
    </span>
  )
}
