import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { isPlainAnchorClick, scrollToSection } from './scrollToSection'
import styles from './HomeTempoRail.module.css'

const SECTIONS = [
  { id: 'training', key: 'trainingLink' },
  { id: 'exercises', key: 'exercisesLink' },
  { id: 'nutrition', key: 'nutritionLink' },
  { id: 'jio', key: 'jioLink' },
  { id: 'faq', key: 'faqLink' },
] as const

/**
 * Desktop tempo index at the right edge: a five-notch chapter rail whose active chapter shows a
 * longer orange tick and a raised label. It doubles as page navigation for the long landing page.
 */
export function HomeTempoRail() {
  const { t } = useTranslation('home')
  const [active, setActive] = useState(-1)
  const [visible, setVisible] = useState(false)
  const frameRef = useRef(0)

  useEffect(() => {
    const measure = () => {
      frameRef.current = 0
      const probe = window.innerHeight * 0.42
      let next = -1
      for (let index = 0; index < SECTIONS.length; index++) {
        const section = document.getElementById(SECTIONS[index].id)
        if (!section) continue
        if (section.getBoundingClientRect().top <= probe) next = index
      }
      const faq = document.getElementById('faq')
      const faqBottom = faq ? faq.getBoundingClientRect().bottom : Number.POSITIVE_INFINITY
      const nextVisible = next >= 0 && faqBottom > window.innerHeight * 0.35
      setActive((prev) => (prev === next ? prev : next))
      setVisible((prev) => (prev === nextVisible ? prev : nextVisible))
    }
    const request = () => {
      if (frameRef.current) return
      frameRef.current = window.requestAnimationFrame(measure)
    }
    request()
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('resize', request)
    return () => {
      window.removeEventListener('scroll', request)
      window.removeEventListener('resize', request)
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current)
    }
  }, [])

  const handleJump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (!isPlainAnchorClick(event)) return
    event.preventDefault()
    scrollToSection(`#${id}`)
  }

  return (
    <nav
      className={styles.rail}
      data-visible={visible ? 'true' : undefined}
      aria-label={t(($) => $.pageNavigation)}
      aria-hidden={!visible || undefined}
    >
      <span className={styles.track} aria-hidden="true" />
      {SECTIONS.map((section, index) => {
        const current = active === index
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={styles.item}
            tabIndex={visible ? undefined : -1}
            data-active={current || undefined}
            aria-current={current ? 'true' : undefined}
            onClick={(event) => handleJump(event, section.id)}
          >
            <span className={styles.label}>{t(($) => $[section.key])}</span>
            <span className={styles.tick} aria-hidden="true" />
          </a>
        )
      })}
    </nav>
  )
}
