import { type RefObject, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { scrollbarVisibility } from '@/shared/ui/scrollbarVisibility'
import { type Entry, readUserEntry } from './jioApi'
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
    const navigation = rail.current
    if (!active || !scroller || !timeline || !navigation) return
    let frame = 0
    let hovered = false
    let focused = navigation.contains(document.activeElement)
    const controller = new AbortController()
    const { signal } = controller
    const visibility = scrollbarVisibility(navigation, () => hovered || focused)
    const update = () => {
      frame = 0
      const scrollable = scroller.scrollHeight > scroller.clientHeight + 1
      navigation.dataset.scrollable = String(scrollable)
      for (const button of navigation.querySelectorAll('button'))
        button.tabIndex = scrollable ? 0 : -1
      if (!scrollable) visibility.reset()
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
      const marker = Array.from(navigation.querySelectorAll('button')).find(
        (button) => button.dataset.requestId === selected?.dataset.entryId,
      )
      if (marker) {
        const bounds = navigation.getBoundingClientRect()
        const rect = marker.getBoundingClientRect()
        if (rect.top < bounds.top) navigation.scrollTop += rect.top - bounds.top
        else if (rect.bottom > bounds.bottom) navigation.scrollTop += rect.bottom - bounds.bottom
      }
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }
    const reveal = () => {
      visibility.show()
      visibility.hideLater()
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(scroller)
    observer.observe(timeline)
    scroller.addEventListener(
      'scroll',
      () => {
        schedule()
        reveal()
      },
      { passive: true, signal },
    )
    navigation.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return
        hovered = true
        visibility.show()
      },
      { signal },
    )
    navigation.addEventListener(
      'pointerleave',
      () => {
        hovered = false
        visibility.hideLater()
      },
      { signal },
    )
    navigation.addEventListener(
      'focusin',
      () => {
        focused = true
        visibility.show()
      },
      { signal },
    )
    navigation.addEventListener(
      'focusout',
      () => {
        focused = false
        visibility.hideLater()
      },
      { signal },
    )
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      controller.abort()
      visibility.dispose()
    }
  }, [active, requestIds, scrollerRef, timelineRef])

  const currentIndex = Math.max(
    0,
    requests.findIndex((request) => request.id === current),
  )
  if (requests.length < 2) return null
  return (
    <nav
      ref={rail}
      className={styles.navigation}
      aria-label={t(($) => $.requestNavigation)}
      data-scrollbar="custom"
    >
      {requests.map((request, index) => {
        const { text, images } = readUserEntry(request)
        const summary = text
          ? text.slice(0, 80)
          : images.length > 0
            ? t(($) => $.attachedImages)
            : ''
        return (
          <button
            key={request.id}
            type="button"
            className={styles.marker}
            data-request-id={request.id}
            aria-current={index === currentIndex ? 'location' : undefined}
            aria-label={
              t(($) => $.jumpToRequest, { number: index + 1 }) + (summary ? ': ' + summary : '')
            }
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
        )
      })}
    </nav>
  )
}
