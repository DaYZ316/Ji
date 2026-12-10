import { Fragment, type ReactNode, useMemo } from 'react'
import { useExerciseMatcher } from './ExerciseIndexContext'
import type { ExerciseNameMatcher } from './exerciseMatcher'
import { ExerciseTerm } from './ExerciseTerm'
import { GlossaryTerm } from './GlossaryTerm'
import { type GlossaryTermId, tokenizeGlossaryTerms } from './terms'

function renderWithExercises(text: string, matcher: ExerciseNameMatcher | null): ReactNode {
  if (!matcher) return text
  const segments = matcher.tokenize(text)
  if (segments.length === 1 && segments[0].type === 'text') return segments[0].value

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{segment.value}</Fragment>
        ) : (
          <ExerciseTerm key={index} exerciseId={segment.exerciseId}>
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
}: {
  text: string
  terms?: readonly GlossaryTermId[]
  exercises?: boolean
}) {
  const contextMatcher = useExerciseMatcher()
  const matcher = exercises ? contextMatcher : null
  const allowedSet = useMemo(() => (terms ? new Set(terms) : undefined), [terms])
  const segments = useMemo(() => tokenizeGlossaryTerms(text, allowedSet), [text, allowedSet])

  if (segments.length === 0) return null
  if (segments.length === 1 && segments[0].type === 'text') {
    return <>{renderWithExercises(segments[0].value, matcher)}</>
  }

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{renderWithExercises(segment.value, matcher)}</Fragment>
        ) : (
          <GlossaryTerm key={index} term={segment.term}>
            {segment.value}
          </GlossaryTerm>
        ),
      )}
    </>
  )
}
