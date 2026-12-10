import { Fragment, type ReactNode, useMemo } from 'react'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import { useExerciseIndexItems, useExerciseMatcher } from './ExerciseIndexContext'
import {
  type ContextExercise,
  createScopedExerciseMatcher,
  type ExerciseNameMatcher,
} from './exerciseMatcher'
import { ExerciseTerm } from './ExerciseTerm'
import { GlossaryTerm } from './GlossaryTerm'
import { type GlossaryTermId, tokenizeGlossaryTerms } from './terms'

function renderWithExercises(
  text: string,
  matcher: ExerciseNameMatcher | null,
  snapshots?: ReadonlyMap<string, ExerciseSnapshot>,
): ReactNode {
  if (!matcher) return text
  const segments = matcher.tokenize(text)
  if (segments.length === 1 && segments[0].type === 'text') return segments[0].value

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{segment.value}</Fragment>
        ) : (
          <ExerciseTerm
            key={index}
            exerciseId={segment.exerciseId}
            snapshot={snapshots?.get(segment.exerciseId)}
          >
            {segment.value}
          </ExerciseTerm>
        ),
      )}
    </>
  )
}

/**
 * Splits localized prose into plain text and clickable italic GlossaryTerm / ExerciseTerm triggers.
 * Never place inside interactive elements like buttons, links, labels, or summaries.
 */
export function GlossaryText({
  text,
  terms,
  exercises = false,
  contextExercises,
}: {
  text: string
  terms?: readonly GlossaryTermId[]
  exercises?: boolean
  contextExercises?: readonly ContextExercise[]
}) {
  const globalMatcher = useExerciseMatcher()
  const globalItems = useExerciseIndexItems()
  const hasContext = Boolean(exercises && contextExercises && contextExercises.length > 0)

  const scopedMatcher = useMemo(() => {
    if (!hasContext || !contextExercises) return null
    return createScopedExerciseMatcher(globalItems, contextExercises)
  }, [hasContext, globalItems, contextExercises])

  const snapshots = useMemo(() => {
    if (!hasContext || !contextExercises) return undefined
    const map = new Map<string, ExerciseSnapshot>()
    for (const item of contextExercises) {
      if (item.snapshot && !map.has(item.id)) {
        map.set(item.id, item.snapshot)
      }
    }
    return map.size > 0 ? map : undefined
  }, [hasContext, contextExercises])

  const matcher = exercises ? (hasContext ? scopedMatcher : globalMatcher) : null
  const allowedSet = useMemo(() => (terms ? new Set(terms) : undefined), [terms])
  const segments = useMemo(() => tokenizeGlossaryTerms(text, allowedSet), [text, allowedSet])

  if (segments.length === 0) return null
  if (segments.length === 1 && segments[0].type === 'text') {
    return <>{renderWithExercises(segments[0].value, matcher, snapshots)}</>
  }

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{renderWithExercises(segment.value, matcher, snapshots)}</Fragment>
        ) : (
          <GlossaryTerm key={index} term={segment.term}>
            {segment.value}
          </GlossaryTerm>
        ),
      )}
    </>
  )
}
