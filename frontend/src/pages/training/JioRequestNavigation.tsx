import { type RefObject, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Entry } from './jioApi'
import styles from './JioRequestNavigation.module.css'

export function JioRequestNavigation({
  requests,
  scrollerRef,
  timelineRef,
  active,
  onNavigate,
}: {
  requests: Entry[]
  scrollerRef: RefObject<HTMLDivElement | null>
  timelineRef: RefObject<HTMLOListElement | null>
  active: boolean
  onNavigate: () => void
}) {
  const { t } = useTranslation('jio')
  const rail = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<string>()
  const requestIds = requests.map((request) => request.id).join(',')
  useEffect(() => {
    const scroller = scrollerRef.current
    const timeline = timelineRef.current
    if (!active || !scroller || !timeline) return
    let frame = 0
    const update = () => {
      frame = 0
      if (!scroller.clientHeight) return
      const items = Array.from(
        timeline.querySelectorAll<HTMLElement>('[data-kind="USER"][data-entry-id]'),
      )
      const readingLine =
        scroller.getBoundingClientRect().top + Math.min(96, scroller.clientHeight / 4)
      let selected: HTMLElement | undefined = items[0]
      for (const item of items) {
        if (item.getBoundingClientRect().top > readingLine) break
        selected = item
      }
      if (
        scroller.scrollHeight > scroller.clientHeight + 1 &&
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 2
      )
        selected = items.at(-1)
      setCurrent(selected?.dataset.entryId)
      const navigation = rail.current
      const marker = Array.from(navigation?.querySelectorAll('button') ?? []).find(
        (button) => button.dataset.requestId === selected?.dataset.entryId,
      )
      if (navigation && marker) {
        const bounds = navigation.getBoundingClientRect()
        const rect = marker.getBoundingClientRect()
        if (rect.top < bounds.top) navigation.scrollTop += rect.top - bounds.top
        else if (rect.bottom > bounds.bottom) navigation.scrollTop += rect.bottom - bounds.bottom
      }
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(scroller)
    observer.observe(timeline)
    scroller.addEventListener('scroll', schedule, { passive: true })
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scroller.removeEventListener('scroll', schedule)
    }
  }, [active, requestIds, scrollerRef, timelineRef])

  const currentIndex = Math.max(
    0,
    requests.findIndex((request) => request.id === current),
  )
  const distanceOffset = requests.length === 1 ? 2 : requests.length <= 3 ? 1 : 0
  if (!requests.length) return null
  return (
    <nav
      ref={rail}
      className={styles.navigation}
      aria-label={t(($) => $.requestNavigation)}
      data-scrollbar="custom"
    >
      {requests.map((request, index) => (
        <button
          key={request.id}
          type="button"
          className={styles.marker}
          data-request-id={request.id}
          aria-current={index === currentIndex ? 'location' : undefined}
          aria-label={
            t(($) => $.jumpToRequest, { number: index + 1 }) +
            (typeof request.content === 'string' ? ': ' + request.content.slice(0, 80) : '')
          }
          ref={(node) => {
            node?.style.setProperty(
              '--request-distance',
              String(Math.min(2, Math.abs(index - currentIndex) + distanceOffset)),
            )
          }}
          onClick={() => {
            const scroller = scrollerRef.current
            const target = Array.from(
              timelineRef.current?.querySelectorAll<HTMLElement>(
                '[data-kind="USER"][data-entry-id]',
              ) ?? [],
            ).find((item) => item.dataset.entryId === request.id)
            if (!scroller || !target) return
            onNavigate()
            scroller.scrollTo({
              top:
                scroller.scrollTop +
                target.getBoundingClientRect().top -
                scroller.getBoundingClientRect().top -
                20,
              behavior: 'instant',
            })
          }}
        >
          <span aria-hidden="true" />
        </button>
      ))}
    </nav>
  )
}
