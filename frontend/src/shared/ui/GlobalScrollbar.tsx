import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './GlobalScrollbar.module.css'
import { smoothPageScroll } from './smoothPageScroll'

export function GlobalScrollbar() {
  const thumbRef = useRef<HTMLDivElement>(null)
  const { t } = useTranslation('common')

  useEffect(() => {
    const thumb = thumbRef.current
    if (!thumb) return

    const root = document.documentElement
    let frame = 0
    let hideTimer = 0
    let fadeTimer = 0
    let hovered = false
    let drag: { pointerId: number; y: number; scrollTop: number } | null = null
    const controller = new AbortController()
    const { signal } = controller

    const show = () => {
      window.clearTimeout(hideTimer)
      window.clearTimeout(fadeTimer)
      thumb.dataset.visible = 'true'
      thumb.dataset.active = 'true'
    }

    const hideLater = () => {
      window.clearTimeout(hideTimer)
      if (hovered || drag || document.activeElement === thumb) return
      hideTimer = window.setTimeout(() => {
        thumb.dataset.visible = 'false'
        fadeTimer = window.setTimeout(() => {
          thumb.dataset.active = 'false'
        }, 1200)
      }, 3000)
    }

    const update = () => {
      frame = 0
      const scroller = document.scrollingElement ?? root
      const viewport = root.clientHeight
      const range = scroller.scrollHeight - viewport
      const height = Math.min(viewport, Math.max(32, (viewport * viewport) / scroller.scrollHeight))
      const progress = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0

      thumb.style.setProperty('--scrollbar-height', `${height}px`)
      thumb.style.setProperty('--scrollbar-offset', `${progress * (viewport - height)}px`)
      thumb.dataset.scrollable = String(range > 0)
      thumb.hidden = range <= 0
      thumb.tabIndex = range > 0 ? 0 : -1
      thumb.setAttribute('aria-valuenow', String(Math.round(progress * 100)))
    }

    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    const onScroll = () => {
      scheduleUpdate()
      show()
      hideLater()
    }

    thumb.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return
        hovered = true
        show()
      },
      { signal },
    )
    thumb.addEventListener(
      'pointerleave',
      () => {
        hovered = false
        hideLater()
      },
      { signal },
    )
    thumb.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== 0 || drag || thumb.dataset.scrollable !== 'true') return
        event.preventDefault()
        drag = {
          pointerId: event.pointerId,
          y: event.clientY,
          scrollTop: (document.scrollingElement ?? root).scrollTop,
        }
        thumb.setPointerCapture(event.pointerId)
        thumb.dataset.dragging = 'true'
        show()
      },
      { signal },
    )
    thumb.addEventListener(
      'pointermove',
      (event) => {
        if (!drag || event.pointerId !== drag.pointerId) return
        const scroller = document.scrollingElement ?? root
        const range = scroller.scrollHeight - root.clientHeight
        const travel = root.clientHeight - thumb.getBoundingClientRect().height
        if (travel <= 0 || range <= 0) return
        window.scrollTo({
          top: Math.min(
            range,
            Math.max(0, drag.scrollTop + ((event.clientY - drag.y) * range) / travel),
          ),
          behavior: 'instant',
        })
      },
      { signal },
    )
    const endDrag = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      drag = null
      thumb.dataset.dragging = 'false'
      if (thumb.hasPointerCapture(event.pointerId)) thumb.releasePointerCapture(event.pointerId)
      const rect = thumb.getBoundingClientRect()
      hovered =
        event.type === 'pointerup' &&
        event.pointerType !== 'touch' &&
        event.clientX >= rect.left &&
        event.clientX < rect.right &&
        event.clientY >= rect.top &&
        event.clientY < rect.bottom
      hideLater()
    }
    thumb.addEventListener('pointerup', endDrag, { signal })
    thumb.addEventListener('pointercancel', endDrag, { signal })
    thumb.addEventListener('lostpointercapture', endDrag, { signal })
    thumb.addEventListener('focus', show, { signal })
    thumb.addEventListener('blur', hideLater, { signal })
    thumb.addEventListener(
      'keydown',
      (event) => {
        const scroller = document.scrollingElement ?? root
        const range = scroller.scrollHeight - root.clientHeight
        let top = scroller.scrollTop
        switch (event.key) {
          case 'ArrowUp':
            top -= 40
            break
          case 'ArrowDown':
            top += 40
            break
          case 'PageUp':
            top -= root.clientHeight * 0.9
            break
          case 'PageDown':
            top += root.clientHeight * 0.9
            break
          case 'Home':
            top = 0
            break
          case 'End':
            top = range
            break
          default:
            return
        }
        event.preventDefault()
        show()
        window.scrollTo({ top: Math.min(range, Math.max(0, top)), behavior: 'instant' })
      },
      { signal },
    )

    const stopSmoothScroll = smoothPageScroll()
    root.classList.add(styles.scrollRoot)
    update()
    const observer = new ResizeObserver(scheduleUpdate)
    observer.observe(root)
    observer.observe(document.body)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', scheduleUpdate)

    return () => {
      stopSmoothScroll()
      root.classList.remove(styles.scrollRoot)
      controller.abort()
      if (drag && thumb.hasPointerCapture(drag.pointerId))
        thumb.releasePointerCapture(drag.pointerId)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', scheduleUpdate)
      window.cancelAnimationFrame(frame)
      window.clearTimeout(hideTimer)
      window.clearTimeout(fadeTimer)
    }
  }, [])

  return (
    <div
      ref={thumbRef}
      className={styles.thumb}
      role="scrollbar"
      aria-label={t(($) => $.navigation.scrollbar)}
      aria-controls="root"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      tabIndex={-1}
    />
  )
}
