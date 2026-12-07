import { Fragment, useMemo } from 'react'
import { GlossaryTerm } from './GlossaryTerm'
import { type GlossaryTermId, tokenizeGlossaryTerms } from './terms'

/**
 * Splits localized prose into plain text and clickable italic GlossaryTerm triggers.
 * Never place inside interactive elements like buttons, links, labels, or summaries.
 */
export function GlossaryText({ text, terms }: { text: string; terms?: readonly GlossaryTermId[] }) {
  const allowedSet = useMemo(() => (terms ? new Set(terms) : undefined), [terms])
  const segments = useMemo(() => tokenizeGlossaryTerms(text, allowedSet), [text, allowedSet])

  if (segments.length === 0) return null
  if (segments.length === 1 && segments[0].type === 'text') return <>{segments[0].value}</>

  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <Fragment key={index}>{segment.value}</Fragment>
        ) : (
          <GlossaryTerm key={index} term={segment.term}>
            {segment.value}
          </GlossaryTerm>
        ),
      )}
    </>
  )
}
