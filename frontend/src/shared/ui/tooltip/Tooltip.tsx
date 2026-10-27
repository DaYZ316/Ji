import type { ReactElement, ReactNode } from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import styles from './Tooltip.module.css'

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
}: {
  content: string
  children: ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
}) {
  if (!content.trim()) return children

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger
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
          className={styles.content}
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          arrowPadding={12}
        >
          {content}
          <TooltipPrimitive.Arrow asChild width={20} height={6}>
            <svg
              className={styles.arrow}
              width="20"
              height="6"
              viewBox="0 0 20 6"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 0H20C16 0 13 3 11 5Q10 6 9 5C7 3 4 0 0 0Z" />
            </svg>
          </TooltipPrimitive.Arrow>
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
