import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { Plan } from './api'

export function useReadingNavigation(plan: Plan) {
  const body = useRef<HTMLDivElement>(null)
  const contents = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [activeSection, setActiveSection] = useState('plan-reading-overview')
  const thumb = useReadingThumb(track, activeSection, plan)

  useEffect(() => {
    const root = body.current
    const navigation = contents.current
    const directory = track.current
    if (!root || !navigation || !directory) return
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
      const scroller = horizontal ? directory : navigation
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

  return { body, contents, track, thumb, activeSection }
}

function useReadingThumb(
  track: RefObject<HTMLDivElement | null>,
  activeSection: string,
  plan: Plan,
) {
  const thumb = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | null>(null)
  const targetKey = useRef('')

  useLayoutEffect(() => {
    const node = track.current
    const indicator = thumb.current
    const selected = node?.querySelector<HTMLAnchorElement>('[aria-current="location"]')
    if (!node || !indicator || !selected) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const narrow = window.matchMedia('(max-width: 959px)')
    const stop = () => {
      animation.current?.cancel()
      animation.current = null
      delete node.dataset.moving
    }
    const place = (animate: boolean) => {
      const bounds = node.getBoundingClientRect()
      const position = selected.getBoundingClientRect()
      const target = {
        x: position.left - bounds.left + node.scrollLeft,
        y: position.top - bounds.top + node.scrollTop,
        width: position.width,
        height: position.height,
      }
      const key = Object.values(target).join(',') + ':' + narrow.matches
      if (key === targetKey.current) return
      const ready = indicator.dataset.ready !== undefined
      // 先读取正在播放的姿态，再取消旧动画，快速反向时从当前帧衔接。
      const current = indicator.getBoundingClientRect()
      const start = {
        x: current.left - bounds.left + node.scrollLeft,
        y: current.top - bounds.top + node.scrollTop,
        width: current.width,
        height: current.height,
      }
      const startClip = getComputedStyle(indicator).clipPath
      const tokens = getComputedStyle(node)
      const milliseconds = (property: string) => {
        const value = tokens.getPropertyValue(property).trim()
        return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
      }
      stop()
      for (const [property, value] of Object.entries(target))
        indicator.style.setProperty('--reading-thumb-' + property, value + 'px')
      indicator.dataset.ready = ''
      targetKey.current = key
      if (!animate || !ready || reduced.matches || typeof indicator.animate !== 'function') return
      const full = 'inset(0 round 999px)'
      const line = narrow.matches
        ? 'inset(calc(100% - 5px) 33.333% 2px round 999px)'
        : 'inset(0 calc(100% - 4px) 0 0 round 4px)'
      const frame = (box: typeof target, clipPath: string, offset: number) => ({
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width + 'px',
        height: box.height + 'px',
        clipPath,
        offset,
      })
      let motion: Animation
      try {
        motion = indicator.animate(
          [
            frame(start, startClip === 'none' ? full : startClip, 0),
            frame(start, line, 0.33),
            frame(target, line, 0.67),
            frame(target, full, 1),
          ],
          {
            duration: milliseconds('--motion-resize') + milliseconds('--motion-move'),
            easing: tokens.getPropertyValue('--ease-out').trim(),
          },
        )
      } catch {
        // 动画不可用时，底层样式已经定位到正确的静态高亮。
        return
      }
      animation.current = motion
      node.dataset.moving = ''
      motion.onfinish = () => {
        if (animation.current === motion) stop()
      }
    }
    place(true)
    const observer = new ResizeObserver(() => place(false))
    observer.observe(node)
    node.querySelectorAll('a').forEach((link) => observer.observe(link))
    reduced.addEventListener('change', stop)
    return () => {
      observer.disconnect()
      reduced.removeEventListener('change', stop)
    }
  }, [track, activeSection, plan])

  useEffect(() => {
    const node = track.current
    return () => {
      animation.current?.cancel()
      animation.current = null
      if (node) delete node.dataset.moving
    }
  }, [track])
  return thumb
}
