import { type ReactNode, useCallback, useContext, useId } from 'react'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import { GlossaryContext } from './GlossaryContext'
import styles from './Glossary.module.css'

/**
 * Inline italic clickable trigger for an exercise name.
 * Uses kinetic cyan styling (`--exercise-*`) to stand apart from brand-orange glossary metrics.
 */
export function ExerciseTerm({
  exerciseId,
  snapshot,
  children,
  className,
}: {
  exerciseId: string
  snapshot?: ExerciseSnapshot
  children: ReactNode
  className?: string
}) {
  const ctx = useContext(GlossaryContext)
  const triggerId = useId()
  const isOpen = Boolean(
    ctx?.activeKind === 'exercise' &&
    ctx.activeExerciseId === exerciseId &&
    ctx.activeAnchor?.id === triggerId,
  )

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      ctx?.toggleExercise(exerciseId, event.currentTarget, snapshot)
    },
    [ctx, exerciseId, snapshot],
  )

  return (
    <button
      id={triggerId}
      type="button"
      className={className ? `${styles.exerciseTerm} ${className}` : styles.exerciseTerm}
      data-exercise-term={exerciseId}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls={isOpen && ctx ? ctx.panelId : undefined}
      onClick={handleClick}
    >
      {children}
    </button>
  )
}
