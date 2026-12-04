import { type ComponentProps, useLayoutEffect, useRef } from 'react'
import styles from './ArrowIcon.module.css'

type Direction = 'left' | 'right' | 'up' | 'down' | 'up-right'

const paths: Record<Direction, string> = {
  left: 'M19 12H5m6-6-6 6 6 6',
  right: 'M5 12h14m-6-6 6 6-6 6',
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  'up-right': 'M6 18 18 6M6 6h12v12',
}

/** Moves each glyph across the containing button or link, which owns the clipping. */
export function ArrowIcon({
  direction = 'right',
  viewBox = '0 0 24 24',
  className,
  children,
  ...props
}: Omit<ComponentProps<'svg'>, 'ref'> & { direction?: Direction }) {
  const icon = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const node = icon.current
    const button = node?.closest<HTMLElement>('button, a[href]')
    if (!node || !button) return
    const content = node.closest<HTMLElement>('[data-arrow-swap]')
    const label = content?.querySelector<HTMLElement>('[data-arrow-label]')
    let readyFrame = 0
    const measure = () => {
      const bounds = button.getBoundingClientRect()
      const glyph = node.getBoundingClientRect()
      if (!glyph.width || !glyph.height) return
      // SVG transforms use viewBox units, so account for the rendered icon size.
      const scaleX = node.viewBox.baseVal.width / glyph.width
      const scaleY = node.viewBox.baseVal.height / glyph.height
      const left = bounds.left - glyph.right - 1
      const right = bounds.right - glyph.left + 1
      const top = bounds.top - glyph.bottom - 1
      const bottom = bounds.bottom - glyph.top + 1
      const exit = direction === 'up-right' ? Math.min(right, -top) : 0
      const enter = direction === 'up-right' ? Math.min(-left, bottom) : 0
      const outX = direction === 'left' ? left : direction === 'right' ? right : exit
      const outY = direction === 'up' ? top : direction === 'down' ? bottom : -exit
      const inX = direction === 'left' ? right : direction === 'right' ? left : -enter
      const inY = direction === 'up' ? bottom : direction === 'down' ? top : enter
      node.style.setProperty('--arrow-out-x', outX * scaleX + 'px')
      node.style.setProperty('--arrow-out-y', outY * scaleY + 'px')
      node.style.setProperty('--arrow-in-x', inX * scaleX + 'px')
      node.style.setProperty('--arrow-in-y', inY * scaleY + 'px')
      let landing = 0
      if (content && label && (direction === 'left' || direction === 'right')) {
        const gap = Number.parseFloat(getComputedStyle(content).columnGap) || 0
        const width = Number.parseFloat(getComputedStyle(node).width) || glyph.width
        const sign = direction === 'right' ? 1 : -1
        content.style.setProperty('--arrow-label-shift', sign * (width + gap) + 'px')
        landing = (-sign * (label.offsetWidth + gap) * node.viewBox.baseVal.width) / width
      }
      node.style.setProperty('--arrow-rest-x', landing + 'px')
      node.dataset.arrowMotion = ''
      if (!('arrowReady' in node.dataset) && !readyFrame) {
        readyFrame = requestAnimationFrame(() => {
          readyFrame = 0
          node.dataset.arrowReady = ''
        })
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(button)
    observer.observe(node)
    if (label) observer.observe(label)
    button.addEventListener('pointerdown', measure)
    button.addEventListener('pointerenter', measure)
    button.addEventListener('focusin', measure)
    return () => {
      cancelAnimationFrame(readyFrame)
      observer.disconnect()
      button.removeEventListener('pointerdown', measure)
      button.removeEventListener('pointerenter', measure)
      button.removeEventListener('focusin', measure)
      delete node.dataset.arrowMotion
      delete node.dataset.arrowReady
    }
  }, [direction, viewBox])
  const glyph = children ?? <path d={paths[direction]} />
  return (
    <svg
      ref={icon}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
      className={`${styles.icon}${className ? ' ' + className : ''}`}
      data-arrow-direction={direction}
      aria-hidden="true"
    >
      <g className={styles.current}>{glyph}</g>
      <g className={styles.incoming}>{glyph}</g>
    </svg>
  )
}
