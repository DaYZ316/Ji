import { type ReactNode, useCallback, useContext, useId } from 'react'
import { GlossaryContext } from './GlossaryContext'
import type { GlossaryTermId } from './terms'
import styles from './Glossary.module.css'

/**
 * Inline italic clickable trigger for a fitness or nutrition glossary term.
 * Keeps translation reads out of individual triggers for zero overhead in long lists and Markdown.
 */
export function GlossaryTerm({
  term,
  children,
  className,
}: {
  term: GlossaryTermId
  children: ReactNode
  className?: string
}) {
  const ctx = useContext(GlossaryContext)
  const triggerId = useId()
  const isOpen = Boolean(ctx?.activeTerm === term && ctx.activeAnchor?.id === triggerId)

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      ctx?.toggle(term, event.currentTarget)
    },
    [ctx, term],
  )

  return (
    <button
      id={triggerId}
      type="button"
      className={className ? `${styles.term} ${className}` : styles.term}
      data-glossary-term={term}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls={isOpen && ctx ? ctx.panelId : undefined}
      onClick={handleClick}
    >
      {children}
    </button>
  )
}
