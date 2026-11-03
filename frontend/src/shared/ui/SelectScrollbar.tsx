import { useEffect, useRef, type RefObject } from 'react'
import scrollbar from './GlobalScrollbar.module.css'
import styles from './SearchSelect.module.css'

export function SelectScrollbar({
  viewport,
  open,
  controls,
  labelledBy,
}: {
  viewport: RefObject<HTMLDivElement | null>
  open: boolean
  controls: string
  labelledBy: string
}) {
  const thumbRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const thumb = thumbRef.current
    const scroller = viewport.current
    if (!thumb || !scroller || !open) return
    const controller = new AbortController()
    const { signal } = controller
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let hideTimer = 0
    let fadeTimer = 0
    let hovered = false
    let drag: { pointerId: number; y: number; scrollTop: number } | null = null
    const clearTimers = () => {
      window.clearTimeout(hideTimer)
      window.clearTimeout(fadeTimer)
    }
    const show = () => {
      if (thumb.dataset.scrollable !== 'true') return
      clearTimers()
      thumb.dataset.visible = 'true'
      thumb.dataset.active = 'true'
    }
    const hideLater = () => {
      clearTimers()
      if (hovered || drag || document.activeElement === thumb) return
      hideTimer = window.setTimeout(() => {
        thumb.dataset.visible = 'false'
        if (reduced.matches) thumb.dataset.active = 'false'
        else
          fadeTimer = window.setTimeout(() => {
            thumb.dataset.active = 'false'
          }, 1200)
      }, 3000)
    }
    const update = () => {
      frame = 0
      const height = scroller.clientHeight
      const range = scroller.scrollHeight - height
      const track = Math.max(0, height - 16)
      const length = Math.min(
        track,
        Math.max(32, (track * height) / Math.max(1, scroller.scrollHeight)),
      )
      const progress = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0
      const scrollable = range > 0 && track > 0
      thumb.style.setProperty('--scrollbar-height', `${length}px`)
      thumb.style.setProperty('--scrollbar-offset', `${8 + progress * (track - length)}px`)
      thumb.dataset.scrollable = String(scrollable)
      thumb.hidden = !scrollable
      thumb.tabIndex = scrollable ? 0 : -1
      thumb.setAttribute('aria-valuenow', String(Math.round(progress * 100)))
      if (!scrollable) {
        clearTimers()
        thumb.dataset.visible = 'false'
        thumb.dataset.active = 'false'
      }
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    scroller.addEventListener(
      'scroll',
      () => {
        schedule()
        show()
        hideLater()
      },
      { signal, passive: true },
    )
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
        drag = { pointerId: event.pointerId, y: event.clientY, scrollTop: scroller.scrollTop }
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
        const range = scroller.scrollHeight - scroller.clientHeight
        const travel = scroller.clientHeight - 16 - thumb.offsetHeight
        if (range <= 0 || travel <= 0) return
        scroller.scrollTo({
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
      if (!drag || drag.pointerId !== event.pointerId) return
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
      'wheel',
      (event) => {
        event.preventDefault()
        event.stopPropagation()
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1
        scroller.scrollBy({ top: event.deltaY * unit, behavior: 'instant' })
      },
      { signal, passive: false },
    )
    thumb.addEventListener(
      'keydown',
      (event) => {
        let top = scroller.scrollTop
        switch (event.key) {
          case 'ArrowUp':
            top -= 40
            break
          case 'ArrowDown':
            top += 40
            break
          case 'PageUp':
            top -= scroller.clientHeight * 0.9
            break
          case 'PageDown':
            top += scroller.clientHeight * 0.9
            break
          case 'Home':
            top = 0
            break
          case 'End':
            top = scroller.scrollHeight
            break
          default:
            return
        }
        event.preventDefault()
        show()
        scroller.scrollTo({
          top: Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, top)),
          behavior: 'instant',
        })
      },
      { signal },
    )
    reduced.addEventListener(
      'change',
      () => {
        if (reduced.matches && thumb.dataset.visible !== 'true') {
          window.clearTimeout(fadeTimer)
          thumb.dataset.active = 'false'
        }
      },
      { signal },
    )
    update()
    const observer = new ResizeObserver(schedule)
    observer.observe(scroller)
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild)
    return () => {
      controller.abort()
      observer.disconnect()
      window.cancelAnimationFrame(frame)
      clearTimers()
      if (drag && thumb.hasPointerCapture(drag.pointerId))
        thumb.releasePointerCapture(drag.pointerId)
      thumb.dataset.visible = 'false'
      thumb.dataset.active = 'false'
      thumb.dataset.dragging = 'false'
      thumb.hidden = true
      thumb.tabIndex = -1
    }
  }, [open, viewport])
  return (
    <div
      ref={thumbRef}
      className={scrollbar.thumb + ' ' + styles.selectScrollbar}
      role="scrollbar"
      aria-controls={controls}
      aria-labelledby={labelledBy}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      tabIndex={-1}
    />
  )
}
