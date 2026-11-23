import { type ReactElement, type ReactNode, useCallback, useRef } from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import styles from './Tooltip.module.css'

/*
 * Curved tail SVG — MIT License
 * Copyright (c) 2026 Codrops
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={500} skipDelayDuration={300}>
      {children}
    </TooltipPrimitive.Provider>
  )
}

export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  open,
  onOpenChange,
}: {
  content: string
  children: ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const contentRef = useCallback((tooltip: HTMLDivElement | null) => {
    if (!tooltip) return
    const updateOrigin = () => {
      const trigger = triggerRef.current
      const placement = tooltip.offsetParent
      if (!trigger || !(placement instanceof HTMLElement)) return
      const target = trigger.getBoundingClientRect()
      // Measure the positioning wrapper, which is unaffected by the tooltip's scale animation.
      const bounds = placement.getBoundingClientRect()
      tooltip.style.setProperty(
        '--tooltip-origin-x',
        `${target.left + target.width / 2 - bounds.left - tooltip.offsetLeft}px`,
      )
      tooltip.style.setProperty(
        '--tooltip-origin-y',
        `${target.top + target.height / 2 - bounds.top - tooltip.offsetTop}px`,
      )
    }
    // Tooltip omits Popper's onPlaced prop; observe its positioning wrapper instead.
    const observer = new MutationObserver(updateOrigin)
    if (tooltip.parentElement)
      observer.observe(tooltip.parentElement, { attributes: true, attributeFilter: ['style'] })
    const frame = requestAnimationFrame(updateOrigin)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  if (!content.trim()) return children

  return (
    <TooltipPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <TooltipPrimitive.Trigger
        ref={triggerRef}
        asChild
        onFocus={(event) => {
          // Restoring pointer focus after a language transition must not reopen the tooltip.
          if (!event.currentTarget.matches(':focus-visible')) event.preventDefault()
        }}
      >
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          ref={contentRef}
          className={styles.content}
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          arrowPadding={12}
        >
          {content}
          <TooltipPrimitive.Arrow asChild width={20} height={10}>
            <svg
              className={styles.arrow}
              width="20"
              height="10"
              viewBox="0 0 80 80"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                transform="rotate(-90 40 40)"
                d="M80,0c0,0-5.631,14.445-25.715,27.213C29.946,42.688,12.79,33.997,3.752,30.417c-3.956-1.567-4.265,1.021-2.966,3.814C16.45,67.934,80,79.614,80,79.614l0,0V0z"
              />
            </svg>
          </TooltipPrimitive.Arrow>
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
