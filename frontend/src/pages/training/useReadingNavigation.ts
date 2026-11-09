import { useEffect, useRef, useState } from 'react'
import type { Plan } from './api'

export function useReadingNavigation(plan: Plan) {
  const body = useRef<HTMLDivElement>(null)
  const contents = useRef<HTMLElement>(null)
  const [activeSection, setActiveSection] = useState('plan-reading-overview')

  useEffect(() => {
    const root = body.current
    const navigation = contents.current
    if (!root || !navigation) return
    const sections = [...root.querySelectorAll<HTMLElement>('[data-reading-section]')]
    const links = [...navigation.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
    const narrow = window.matchMedia('(max-width: 959px)')
    let frame: number | undefined
    let activeId: string | undefined

    const update = () => {
      frame = undefined
      // 以视口上方的阅读位置判定章节，长教程中途也保留当前动作。
      const readingLine = Math.min(120, window.innerHeight * 0.2)
      let current = sections[0]
      for (const section of sections) {
        if (section.getBoundingClientRect().top > readingLine) break
        current = section
      }
      const last = sections.at(-1)
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (
        last &&
        maxScroll > 0 &&
        window.scrollY >= maxScroll - 2 &&
        last.getBoundingClientRect().top < window.innerHeight
      )
        current = last
      if (!current) return
      const nextId = current.id
      if (nextId !== activeId) {
        activeId = nextId
        setActiveSection(nextId)
      }

      const link = links.find((item) => item.hash === '#' + nextId)
      if (!link) return
      const horizontal = narrow.matches
      const scroller = horizontal ? link.closest('ol') : navigation
      if (!scroller) return
      const bounds = scroller.getBoundingClientRect()
      const item = link.getBoundingClientRect()
      // 仅调整目录内部的滚动位置，不能让跟随高亮带动正文或抢走焦点。
      if (horizontal) {
        if (item.left < bounds.left + 8) scroller.scrollLeft += item.left - bounds.left - 8
        else if (item.right > bounds.right - 8) scroller.scrollLeft += item.right - bounds.right + 8
      } else {
        if (item.top < bounds.top + 8) scroller.scrollTop += item.top - bounds.top - 8
        else if (item.bottom > bounds.bottom - 8)
          scroller.scrollTop += item.bottom - bounds.bottom + 8
      }
    }
    const schedule = () => {
      if (frame === undefined) frame = window.requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    sections.forEach((section) => observer.observe(section))
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('hashchange', schedule)
    schedule()
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('hashchange', schedule)
    }
  }, [plan])

  return { body, contents, activeSection }
}
