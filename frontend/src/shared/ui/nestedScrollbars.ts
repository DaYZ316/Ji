import styles from './GlobalScrollbar.module.css'
import { scrollbarVisibility } from './scrollbarVisibility'

type Axis = 'vertical' | 'horizontal'
type CornerRadius = { x: number; y: number }
const overlay = '[data-scrollbar-overlay]'

function parseCornerRadius(value: string): CornerRadius {
  const parts = value.trim().split(/\s+/)
  const parsePx = (token: string | undefined) => {
    const num = Number.parseFloat(token ?? '')
    return Number.isFinite(num) && num > 0 ? num : 0
  }
  const x = parsePx(parts[0])
  const y = parts.length > 1 ? parsePx(parts[1]) : x
  return { x, y }
}

function innerCorner(
  radiusValue: string,
  borderXWidth: string,
  borderYWidth: string,
  scaleX: number,
  scaleY: number,
): CornerRadius {
  const raw = parseCornerRadius(radiusValue)
  const bx = Number.parseFloat(borderXWidth) || 0
  const by = Number.parseFloat(borderYWidth) || 0
  return {
    x: Math.max(0, raw.x - bx) * scaleX,
    y: Math.max(0, raw.y - by) * scaleY,
  }
}

function cornerIntrusion(edgeGap: number, crossRadius: number, axisRadius: number): number {
  if (axisRadius <= 0 || edgeGap >= crossRadius) return 0
  if (crossRadius <= 0 || edgeGap <= 0) return axisRadius
  const ratio = (crossRadius - edgeGap) / crossRadius
  return axisRadius * (1 - Math.sqrt(Math.max(0, 1 - ratio * ratio)))
}

function createScrollbar(scroller: HTMLElement, axis: Axis, label: string, wake: () => void) {
  const horizontal = axis === 'horizontal'
  const track = document.createElement('div')
  track.className = styles.nestedTrack
  track.dataset.scrollbarOverlay = ''
  const popup = scroller.closest<HTMLElement>('[popover], dialog')
  if (popup) track.popover = 'manual'
  const thumb = document.createElement('div')
  thumb.className = styles.thumb + ' ' + styles.nestedThumb
  thumb.dataset.orientation = axis
  thumb.setAttribute('role', 'scrollbar')
  thumb.setAttribute('aria-orientation', axis)
  thumb.setAttribute('aria-controls', scroller.id)
  const labelledBy = scroller.getAttribute('aria-labelledby')
  if (labelledBy) thumb.setAttribute('aria-labelledby', labelledBy)
  else thumb.setAttribute('aria-label', scroller.getAttribute('aria-label') || label)
  thumb.setAttribute('aria-valuemin', '0')
  thumb.setAttribute('aria-valuemax', '100')
  thumb.tabIndex = -1
  track.append(thumb)
  // Stay inside a popup's DOM boundary for outside-click, inert and focus handling.
  ;(popup ?? document.body).append(track)
  const controller = new AbortController()
  const { signal } = controller
  let hovered = false
  let drag: { pointerId: number; start: number; offset: number } | null = null
  let travel = 0
  const position = () => (horizontal ? scroller.scrollLeft : scroller.scrollTop)
  const viewport = () => (horizontal ? scroller.clientWidth : scroller.clientHeight)
  const range = () =>
    Math.max(0, (horizontal ? scroller.scrollWidth : scroller.scrollHeight) - viewport())
  const move = (offset: number) => {
    const value = Math.max(0, Math.min(range(), offset))
    scroller.scrollTo(
      horizontal ? { left: value, behavior: 'instant' } : { top: value, behavior: 'instant' },
    )
  }
  const alwaysVisible = () => scroller.dataset.scrollbar === 'visible'
  const visibility = scrollbarVisibility(
    thumb,
    () => alwaysVisible() || hovered || drag !== null || document.activeElement === thumb,
  )
  const show = () => {
    visibility.show()
    visibility.hideLater()
    wake()
  }
  const release = () => {
    const pointerId = drag?.pointerId
    drag = null
    thumb.dataset.dragging = 'false'
    if (pointerId !== undefined && thumb.hasPointerCapture(pointerId))
      thumb.releasePointerCapture(pointerId)
  }
  const update = () => {
    const rect = scroller.getBoundingClientRect()
    const scrollerCss = getComputedStyle(scroller)
    const scaleX = scroller.offsetWidth > 0 ? rect.width / scroller.offsetWidth : 1
    const scaleY = scroller.offsetHeight > 0 ? rect.height / scroller.offsetHeight : 1
    const x = rect.left + scroller.clientLeft * scaleX
    const y = rect.top + scroller.clientTop * scaleY
    const width = scroller.clientWidth * scaleX
    const height = scroller.clientHeight * scaleY

    let left = Math.max(0, x)
    let top = Math.max(0, y)
    let right = Math.min(document.documentElement.clientWidth, x + width)
    let bottom = Math.min(document.documentElement.clientHeight, y + height)

    let tl = innerCorner(
      scrollerCss.borderTopLeftRadius,
      scrollerCss.borderLeftWidth,
      scrollerCss.borderTopWidth,
      scaleX,
      scaleY,
    )
    let tr = innerCorner(
      scrollerCss.borderTopRightRadius,
      scrollerCss.borderRightWidth,
      scrollerCss.borderTopWidth,
      scaleX,
      scaleY,
    )
    let br = innerCorner(
      scrollerCss.borderBottomRightRadius,
      scrollerCss.borderRightWidth,
      scrollerCss.borderBottomWidth,
      scaleX,
      scaleY,
    )
    let bl = innerCorner(
      scrollerCss.borderBottomLeftRadius,
      scrollerCss.borderLeftWidth,
      scrollerCss.borderBottomWidth,
      scaleX,
      scaleY,
    )

    let startInset = horizontal ? bl.x : tr.y
    let endInset = horizontal ? br.x : br.y

    for (
      let parent = scroller.parentElement;
      parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      const css = getComputedStyle(parent)
      const bounds = parent.getBoundingClientRect()
      const pScaleX = parent.offsetWidth > 0 ? bounds.width / parent.offsetWidth : 1
      const pScaleY = parent.offsetHeight > 0 ? bounds.height / parent.offsetHeight : 1
      const pLeft = bounds.left + parent.clientLeft * pScaleX
      const pTop = bounds.top + parent.clientTop * pScaleY
      const pRight = pLeft + parent.clientWidth * pScaleX
      const pBottom = pTop + parent.clientHeight * pScaleY

      if (css.overflowX !== 'visible' && css.overflowY !== 'visible') {
        const pTL = innerCorner(
          css.borderTopLeftRadius,
          css.borderLeftWidth,
          css.borderTopWidth,
          pScaleX,
          pScaleY,
        )
        const pTR = innerCorner(
          css.borderTopRightRadius,
          css.borderRightWidth,
          css.borderTopWidth,
          pScaleX,
          pScaleY,
        )
        const pBR = innerCorner(
          css.borderBottomRightRadius,
          css.borderRightWidth,
          css.borderBottomWidth,
          pScaleX,
          pScaleY,
        )
        const pBL = innerCorner(
          css.borderBottomLeftRadius,
          css.borderLeftWidth,
          css.borderBottomWidth,
          pScaleX,
          pScaleY,
        )
        const gapLeft = x - pLeft
        const gapTop = y - pTop
        const gapRight = pRight - (x + width)
        const gapBottom = pBottom - (y + height)

        if (Math.abs(gapTop) < 1 && Math.abs(gapLeft) < 1) tl = pTL
        if (Math.abs(gapTop) < 1 && Math.abs(gapRight) < 1) tr = pTR
        if (Math.abs(gapBottom) < 1 && Math.abs(gapRight) < 1) br = pBR
        if (Math.abs(gapBottom) < 1 && Math.abs(gapLeft) < 1) bl = pBL

        if (!horizontal) {
          startInset = Math.max(
            startInset,
            Math.max(0, cornerIntrusion(gapRight, pTR.x, pTR.y) - Math.max(0, gapTop)),
          )
          endInset = Math.max(
            endInset,
            Math.max(0, cornerIntrusion(gapRight, pBR.x, pBR.y) - Math.max(0, gapBottom)),
          )
        } else {
          startInset = Math.max(
            startInset,
            Math.max(0, cornerIntrusion(gapBottom, pBL.y, pBL.x) - Math.max(0, gapLeft)),
          )
          endInset = Math.max(
            endInset,
            Math.max(0, cornerIntrusion(gapBottom, pBR.y, pBR.x) - Math.max(0, gapRight)),
          )
        }
      }
      if (css.overflowX !== 'visible') {
        left = Math.max(left, pLeft)
        right = Math.min(right, pRight)
      }
      if (css.overflowY !== 'visible') {
        top = Math.max(top, pTop)
        bottom = Math.min(bottom, pBottom)
      }
    }
    const trackLength = Math.max(0, horizontal ? width : height)
    const insetStart = Math.min(startInset, trackLength / 2)
    const insetEnd = Math.min(endInset, Math.max(0, trackLength - insetStart))
    const usableLength = Math.max(0, trackLength - insetStart - insetEnd)
    const length = Math.min(
      usableLength,
      Math.max(32, (usableLength * viewport()) / Math.max(1, viewport() + range())),
    )
    travel = Math.max(0, usableLength - length)
    const progress = range() > 0 ? Math.max(0, Math.min(1, position() / range())) : 0
    const borderRadius = `${Math.round(tl.x)}px ${Math.round(tr.x)}px ${Math.round(br.x)}px ${Math.round(bl.x)}px / ${Math.round(tl.y)}px ${Math.round(tr.y)}px ${Math.round(br.y)}px ${Math.round(bl.y)}px`
    const scrollable =
      range() > 1 &&
      trackLength > 0 &&
      usableLength > 0 &&
      right > left &&
      bottom > top &&
      scrollerCss.visibility === 'visible' &&
      !scroller.closest('[inert], [aria-hidden="true"], [data-open="false"]') &&
      (horizontal ? y + height <= bottom + 0.5 : x + width <= right + 0.5)
    const persistent = alwaysVisible()
    thumb.dataset.scrollable = String(scrollable)
    thumb.dataset.alwaysVisible = String(persistent)
    thumb.hidden = !scrollable
    thumb.tabIndex = scrollable ? 0 : -1
    if (!scrollable) {
      release()
      hovered = false
      visibility.reset()
      track.hidden = true
      if (popup && track.matches(':popover-open')) track.hidePopover()
      return
    }
    for (const [key, value] of Object.entries({
      x,
      y,
      width,
      height,
      'clip-top': Math.max(0, top - y),
      'clip-right': Math.max(0, x + width - right),
      'clip-bottom': Math.max(0, y + height - bottom),
      'clip-left': Math.max(0, left - x),
    }))
      track.style.setProperty(`--scrollbar-track-${key}`, `${value}px`)
    thumb.style.setProperty('--scrollbar-height', `${length}px`)
    thumb.style.setProperty('--scrollbar-offset', `${insetStart + progress * travel}px`)
    track.style.setProperty('--scrollbar-track-radius', borderRadius)
    thumb.setAttribute('aria-valuenow', String(Math.round(progress * 100)))
    track.hidden = false
    if (popup && !track.matches(':popover-open')) track.showPopover()
    if (persistent) visibility.show()
  }
  scroller.addEventListener(
    'scroll',
    () => {
      update()
      show()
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
      visibility.hideLater()
    },
    { signal },
  )
  thumb.addEventListener('focus', show, { signal })
  thumb.addEventListener('blur', visibility.hideLater, { signal })
  thumb.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || drag || thumb.dataset.scrollable !== 'true') return
      event.preventDefault()
      event.stopPropagation()
      drag = {
        pointerId: event.pointerId,
        start: horizontal ? event.clientX : event.clientY,
        offset: position(),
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
      if (!drag || event.pointerId !== drag.pointerId || travel <= 0) return
      move(
        drag.offset +
          (((horizontal ? event.clientX : event.clientY) - drag.start) * range()) / travel,
      )
    },
    { signal },
  )
  const endDrag = (event: PointerEvent) => {
    if (!drag || drag.pointerId !== event.pointerId) return
    release()
    const rect = thumb.getBoundingClientRect()
    hovered =
      event.type === 'pointerup' &&
      event.pointerType !== 'touch' &&
      event.clientX >= rect.left &&
      event.clientX < rect.right &&
      event.clientY >= rect.top &&
      event.clientY < rect.bottom
    visibility.hideLater()
  }
  thumb.addEventListener('pointerup', endDrag, { signal })
  thumb.addEventListener('pointercancel', endDrag, { signal })
  thumb.addEventListener('lostpointercapture', endDrag, { signal })
  thumb.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) return
      event.preventDefault()
      event.stopPropagation()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport() : 1
      move(position() + (horizontal ? event.deltaX || event.deltaY : event.deltaY) * unit)
    },
    { signal, passive: false },
  )
  thumb.addEventListener(
    'keydown',
    (event) => {
      const delta: Record<string, number> = {
        [horizontal ? 'ArrowLeft' : 'ArrowUp']: -40,
        [horizontal ? 'ArrowRight' : 'ArrowDown']: 40,
        PageUp: -viewport() * 0.9,
        PageDown: viewport() * 0.9,
      }
      if (!(event.key in delta) && event.key !== 'Home' && event.key !== 'End') return
      event.preventDefault()
      event.stopPropagation()
      show()
      move(event.key === 'Home' ? 0 : event.key === 'End' ? range() : position() + delta[event.key])
    },
    { signal },
  )
  update()
  return {
    update,
    active: () => (alwaysVisible() ? hovered || drag !== null : thumb.dataset.active === 'true'),
    dispose: () => {
      controller.abort()
      release()
      visibility.dispose()
      track.remove()
    },
  }
}

export function nestedScrollbars(label: string) {
  const touchOnly =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: none) and (pointer: coarse)')
      : null
  const isTouchOnly = () => Boolean(touchOnly?.matches)
  const areas = new Map<
    HTMLElement,
    {
      id: string | null
      bars: Map<Axis, ReturnType<typeof createScrollbar>>
    }
  >()
  let nextId = 0
  let frame = 0
  let discover = true
  const tick = () => {
    frame = 0
    if (discover) {
      discover = false
      const candidates = new Set(areas.keys())
      const touchMode = isTouchOnly()
      const selector = touchMode ? '[data-scrollbar="visible"]' : '*'
      document.body.querySelectorAll<HTMLElement>(selector).forEach((node) => {
        if (
          !node.closest(overlay) &&
          (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1)
        )
          candidates.add(node)
      })
      for (const node of candidates) {
        const css = getComputedStyle(node)
        const axes: Axis[] = []
        const scrolling =
          node.isConnected &&
          node !== document.body &&
          node.dataset.scrollbar !== 'hidden' &&
          (!touchMode || node.dataset.scrollbar === 'visible') &&
          !node.closest(overlay) &&
          (/^(auto|scroll)$/.test(css.overflowY) || /^(auto|scroll)$/.test(css.overflowX))
        if (scrolling) {
          if (
            node.dataset.scrollbar !== 'custom' &&
            /^(auto|scroll)$/.test(css.overflowY) &&
            node.scrollHeight > node.clientHeight + 1
          )
            axes.push('vertical')
          if (/^(auto|scroll)$/.test(css.overflowX) && node.scrollWidth > node.clientWidth + 1)
            axes.push('horizontal')
        }
        let area = areas.get(node)
        if (!area && axes.length) {
          const id = node.id ? null : `ji-scroll-area-${++nextId}`
          if (id) node.id = id
          area = { id, bars: new Map() }
          areas.set(node, area)
          node.classList.add(styles.scrollRoot)
          resize.observe(node)
        }
        if (!area) continue
        for (const [axis, bar] of area.bars) {
          if (!axes.includes(axis)) {
            bar.dispose()
            area.bars.delete(axis)
          }
        }
        for (const axis of axes) {
          if (!area.bars.has(axis)) area.bars.set(axis, createScrollbar(node, axis, label, wake))
        }
        // Keep the native override on an empty scroll area: restoring native gutters
        // can itself cause overflow and otherwise oscillate on every resize observation.
        if (!scrolling) {
          resize.unobserve(node)
          node.classList.remove(styles.scrollRoot)
          if (area.id && node.id === area.id) node.removeAttribute('id')
          areas.delete(node)
        }
      }
    }
    let active = false
    for (const area of areas.values())
      for (const bar of area.bars.values()) {
        bar.update()
        active ||= bar.active()
      }
    // Follow moving/resizing ancestors while a thumb is visible, including exit transitions.
    if (active) wake()
  }
  const wake = () => {
    if (!frame) frame = window.requestAnimationFrame(tick)
  }
  const refresh = () => {
    discover = true
    wake()
  }
  const onBodyResize = () => {
    if (
      isTouchOnly() &&
      areas.size === 0 &&
      document.body.querySelector('[data-scrollbar="visible"]') === null
    ) {
      return
    }
    refresh()
  }
  const resize = new ResizeObserver(onBodyResize)
  resize.observe(document.body)
  const touchesVisibleScrollbar = (node: Node) =>
    node instanceof Element &&
    (node.matches('[data-scrollbar="visible"]') ||
      node.closest('[data-scrollbar="visible"]') !== null ||
      node.querySelector('[data-scrollbar="visible"]') !== null)
  const insideTrackedArea = (node: Node) => {
    for (const areaNode of areas.keys()) {
      if (areaNode.contains(node)) return true
    }
    return false
  }
  const mutations = new MutationObserver((records) => {
    const touchMode = isTouchOnly()
    if (
      records.some((record) => {
        if (record.target instanceof Element && record.target.closest(overlay)) return false
        if (touchMode) {
          if (record.attributeName === 'data-scrollbar') return true
          if (touchesVisibleScrollbar(record.target) || insideTrackedArea(record.target)) {
            return true
          }
          if (record.type === 'childList') {
            return [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].some(
              (node) => touchesVisibleScrollbar(node),
            )
          }
          return false
        }
        if (record.type !== 'childList') return true
        return [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].some(
          (node) => !(node instanceof Element && node.matches(overlay)),
        )
      })
    )
      refresh()
  })
  mutations.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      'class',
      'style',
      'hidden',
      'inert',
      'aria-hidden',
      'data-open',
      'data-scrollbar',
    ],
  })
  const onScroll = (event: Event) => {
    if (isTouchOnly()) {
      if (event.target instanceof HTMLElement) {
        if (areas.has(event.target)) wake()
        else if (event.target.dataset.scrollbar === 'visible') refresh()
      }
      return
    }
    if (
      event.target instanceof HTMLElement &&
      event.target.dataset.scrollbar !== 'custom' &&
      event.target.dataset.scrollbar !== 'hidden' &&
      !areas.has(event.target)
    )
      refresh()
    else wake()
  }
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  const onToggle = (event: Event) => {
    if (!(event.target instanceof Element && event.target.closest(overlay))) refresh()
  }
  document.addEventListener('toggle', onToggle, true)
  document.addEventListener('load', refresh, true)
  document.fonts.addEventListener('loadingdone', refresh)
  window.addEventListener('resize', refresh)
  touchOnly?.addEventListener?.('change', refresh)
  wake()
  return () => {
    touchOnly?.removeEventListener?.('change', refresh)
    mutations.disconnect()
    resize.disconnect()
    document.removeEventListener('scroll', onScroll, true)
    document.removeEventListener('toggle', onToggle, true)
    document.removeEventListener('load', refresh, true)
    document.fonts.removeEventListener('loadingdone', refresh)
    window.removeEventListener('resize', refresh)
    window.cancelAnimationFrame(frame)
    for (const [node, area] of areas) {
      for (const bar of area.bars.values()) bar.dispose()
      node.classList.remove(styles.scrollRoot)
      if (area.id && node.id === area.id) node.removeAttribute('id')
    }
  }
}
