import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './HomeMarquee.module.css'
import { useHomeReveal } from './useHomeReveal'

const PRIMARY_ITEMS = [
  { key: 'cycle', href: '#training' },
  { key: 'exercises', href: '#exercises' },
  { key: 'oil', href: '#nutrition' },
  { key: 'pr', href: '#training' },
  { key: 'tdee', href: '#nutrition' },
  { key: 'meal', href: '#jio' },
] as const

const SECONDARY_KEYS = [
  'schedule',
  'offline',
  'timer',
  'setTypes',
  'rpe',
  'swap',
  'volume',
  'refuel',
] as const

const GROUP_COPIES = [0, 1, 2, 3] as const

/**
 * Dual-lane counter-scrolling cadence ticker for the public landing page,
 * pairing clickable slanted sport-metric anchors with a fine stopwatch ruler
 * and a subtle reverse technical-capability track.
 */
export function HomeMarquee() {
  const { t } = useTranslation('home')
  const { ref: revealRef, revealed } = useHomeReveal<HTMLElement>({ margin: '0px' })

  const primaryItems = PRIMARY_ITEMS.map(({ key, href }) => ({
    key,
    href,
    metric: t(($) => $.marquee.primary[key].metric),
    unit: t(($) => $.marquee.primary[key].unit),
    label: t(($) => $.marquee.primary[key].label),
  }))

  const secondaryItems = SECONDARY_KEYS.map((key) => ({
    key,
    label: t(($) => $.marquee.secondary[key]),
  }))

  const handleJump = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !href.startsWith('#')
    ) {
      return
    }
    const target = document.getElementById(href.slice(1))
    if (!target) return
    event.preventDefault()
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    if (window.location.hash !== href) {
      window.history.pushState(null, '', href)
    }
  }

  return (
    <section
      ref={revealRef}
      className={styles.band}
      aria-label={t(($) => $.marquee.ariaLabel)}
      data-revealed={revealed ? 'true' : undefined}
    >
      <div className={styles.primaryLane}>
        <div className={styles.primaryTrack}>
          {GROUP_COPIES.map((copy) => {
            const decorative = copy > 0
            return (
              <div
                key={`primary-${copy}`}
                className={styles.primaryGroup}
                aria-hidden={decorative || undefined}
              >
                {primaryItems.map((item) => (
                  <span key={`${copy}-${item.key}`} className={styles.primaryEntry}>
                    <a
                      href={item.href}
                      className={styles.primaryItem}
                      tabIndex={decorative ? -1 : undefined}
                      onClick={(event) => handleJump(event, item.href)}
                    >
                      <span className={styles.metric}>
                        <span className={styles.metricValue}>{item.metric}</span>
                        <span className={styles.metricUnit}>{item.unit}</span>
                      </span>
                      <span className={styles.primaryTitle}>{item.label}</span>
                      <svg
                        className={styles.primaryArrow}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M7 7 17 17M17 7v10H7" />
                      </svg>
                    </a>
                    <svg
                      className={styles.primarySep}
                      viewBox="0 0 14 16"
                      fill="none"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path className={styles.sepLead} d="M6.5 2.5 3.5 13.5" />
                      <path className={styles.sepEcho} d="M10.5 5 8.2 13.5" />
                    </svg>
                  </span>
                ))}
              </div>
            )
          })}
        </div>
      </div>

      <div className={styles.rulerSeam} aria-hidden="true" />

      <div className={styles.secondaryLane} aria-hidden="true">
        <div className={styles.secondaryTrack}>
          {GROUP_COPIES.map((copy) => (
            <div key={`secondary-${copy}`} className={styles.secondaryGroup} aria-hidden="true">
              {secondaryItems.map((item, idx) => (
                <span key={`${copy}-${item.key}`} className={styles.secondaryItem}>
                  <span
                    className={styles.secondarySep}
                    data-accent={idx % 2 === 0 ? 'true' : undefined}
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
