import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { Plan } from './api'

type ReadingJump = { id: string }

export function useReadingNavigation(plan: Plan) {
  const body = useRef<HTMLDivElement>(null)
  const contents = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLSpanElement>(null)
  const [activeSection, setActiveSection] = useState('plan-reading-overview')
  const [jump, setJump] = useState<ReadingJump>()
  const requested = useRef<ReadingJump | undefined>(undefined)
  const { thumb, animation: thumbAnimation } = useReadingThumb(track, activeSection, plan)
  const selectSection = useCallback((id: string) => {
    const section = document.getElementById(id)
    if (!section || !body.current?.contains(section)) return
    const next = { id }
    requested.current = next
    setActiveSection(id)
    setJump(next)
  }, [])

  useEffect(() => {
    const root = body.current
    const navigation = contents.current
    const directory = track.current
    if (!root || !navigation || !directory) return
    const sections = [...root.querySelectorAll<HTMLElement>('[data-reading-section]')]
    const links = [...navigation.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
    const compact = rail.current
    const nodes = [...(compact?.querySelectorAll<HTMLElement>('[data-reading-target]') ?? [])]
    let frame: number | undefined
    let activeId: string | undefined

    const update = () => {
      frame = undefined
      // 以视口上方的阅读位置判定章节，长教程中途也保留当前动作。
      const readingLine = Math.min(120, window.innerHeight * 0.2)
      let current = sections.find((section) => section.id === requested.current?.id)
      if (!current) {
        current = sections[0]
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
      }
      if (!current) return
      const nextId = current.id
      if (nextId !== activeId) {
        activeId = nextId
        setActiveSection(nextId)
      }

      // 两种目录只调整内部位置，不能让跟随高亮带动正文或抢走焦点。
      const reveal = (scroller: HTMLElement, item: HTMLElement) => {
        const bounds = scroller.getBoundingClientRect()
        const rect = item.getBoundingClientRect()
        if (rect.top < bounds.top + 8) scroller.scrollTop += rect.top - bounds.top - 8
        else if (rect.bottom > bounds.bottom - 8)
          scroller.scrollTop += rect.bottom - bounds.bottom + 8
      }
      const link = links.find((item) => item.hash === '#' + nextId)
      if (link) reveal(navigation, link)
      const marker = nodes.find((item) => item.dataset.readingTarget === nextId)
      if (compact && marker) reveal(compact, marker)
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
  }, [plan, jump])

  useEffect(() => {
    if (!jump) return
    const section = document.getElementById(jump.id)
    if (!section || !body.current?.contains(section)) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let completed = false
    let scrolling = false
    let startedAt = 0
    let goal = 0
    const position = () => {
      const margin = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0
      const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      return Math.min(
        maximum,
        Math.max(0, section.getBoundingClientRect().top + window.scrollY - margin),
      )
    }
    const finish = (interrupted = false) => {
      if (completed) return
      completed = true
      window.cancelAnimationFrame(frame)
      if (interrupted && scrolling) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
      if (requested.current === jump) {
        requested.current = undefined
        setJump((current) => (current === jump ? undefined : current))
      }
    }
    const tick = (time: number) => {
      if (completed) return
      if (!section.isConnected) {
        finish(true)
        return
      }
      if (!scrolling) {
        // 等真实滑块动画结束再开始滚动，不用固定延时猜测动画完成时间。
        const motion = thumbAnimation.current
        if (motion && (motion.pending || motion.playState === 'running')) {
          frame = window.requestAnimationFrame(tick)
          return
        }
        scrolling = true
        startedAt = time
        goal = position()
        window.history.replaceState(window.history.state, '', '#' + jump.id)
        window.scrollTo({ top: goal, behavior: reduced.matches ? 'instant' : 'smooth' })
      } else {
        // 懒加载图片改变章节位置时，重新对齐真实节点。
        const next = position()
        if (Math.abs(next - goal) > 2) {
          goal = next
          window.scrollTo({ top: goal, behavior: reduced.matches ? 'instant' : 'smooth' })
        }
      }
      if (Math.abs(window.scrollY - goal) < 2) finish()
      else if (time - startedAt > 4000) finish(true)
      else frame = window.requestAnimationFrame(tick)
    }
    const interrupt = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(
          event.key,
        )
      )
        return
      if (
        event.target instanceof Node &&
        contents.current?.contains(event.target) &&
        !(event instanceof KeyboardEvent && event.key === 'Escape')
      )
        return
      finish(true)
    }
    const reduceMotion = () => {
      if (reduced.matches && scrolling && !completed) {
        window.scrollTo({ top: position(), behavior: 'instant' })
        finish()
      }
    }
    frame = window.requestAnimationFrame(tick)
    document.addEventListener('wheel', interrupt, { passive: true, capture: true })
    document.addEventListener('pointerdown', interrupt, true)
    document.addEventListener('keydown', interrupt, true)
    reduced.addEventListener('change', reduceMotion)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('wheel', interrupt, true)
      document.removeEventListener('pointerdown', interrupt, true)
      document.removeEventListener('keydown', interrupt, true)
      reduced.removeEventListener('change', reduceMotion)
      if (!completed && scrolling) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
      if (requested.current === jump) requested.current = undefined
    }
  }, [jump, thumbAnimation])

  return { body, contents, track, thumb, rail, activeSection, selectSection }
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
      const key = Object.values(target).join(',')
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
      const line = 'inset(0 calc(100% - 4px) 0 0 round 4px)'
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
  return { thumb, animation }
}
