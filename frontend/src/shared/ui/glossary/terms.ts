export const GLOSSARY_TERM_IDS = [
  'rpe',
  'rir',
  'e1rm',
  'tdee',
  'ema',
  'pr',
  'bmi',
  'bmr',
  'deload',
  'effectiveVolume',
  'progressiveOverload',
] as const

export type GlossaryTermId = (typeof GLOSSARY_TERM_IDS)[number]

const TERM_ID_SET: ReadonlySet<string> = new Set(GLOSSARY_TERM_IDS)

export function isGlossaryTermId(value: string): value is GlossaryTermId {
  return TERM_ID_SET.has(value)
}

export type GlossarySegment =
  { type: 'text'; value: string } | { type: 'term'; term: GlossaryTermId; value: string }

const TERM_ALIASES: Record<GlossaryTermId, readonly string[]> = {
  rpe: ['RPE'],
  rir: ['RIR'],
  e1rm: [
    'Epley e1RM',
    'Epley 1RM',
    'estimated 1RM',
    'Estimated 1RM',
    '估算 1RM',
    'e1RM',
    'E1RM',
    '1RM',
  ],
  tdee: ['Adaptive TDEE', 'adaptive TDEE', '自适应 TDEE', 'TDEE'],
  ema: ['EMA 趋势体重', 'EMA 趋势', 'EMA trend', 'EMA'],
  pr: ['PRs', 'PR'],
  bmi: ['BMI'],
  bmr: ['基础代谢率', 'BMR'],
  deload: ['减载周', '减载期', '自动减载', 'Deload', 'deload'],
  effectiveVolume: [
    'effective volume',
    'Effective volume',
    'effective sets',
    'Effective sets',
    '有效总容量',
    '有效正式组',
    '有效容量',
    '有效组数',
    '有效组',
  ],
  progressiveOverload: ['Progressive overload', 'progressive overload', '渐进超负荷', '渐进负荷'],
}

const ASCII_WORD_CHAR = /^[A-Za-z0-9_]$/

const SCALE_ADJACENT_TERMS: ReadonlySet<GlossaryTermId> = new Set(['rpe', 'rir'])
const SCALE_NUMBER_PATTERN = '[0-9]+(?:\\.[0-9]+)?(?![A-Za-z0-9_])(?!\\.[0-9])'
const SCALE_VALUE_SUFFIX = `[ \\t]*${SCALE_NUMBER_PATTERN}(?:[ \\t]*[-–—~～][ \\t]*${SCALE_NUMBER_PATTERN})?`

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildPattern(alias: string, term: GlossaryTermId): string {
  const escaped = escapeRegex(alias)
  const prefix = ASCII_WORD_CHAR.test(alias[0] ?? '') ? '(?<![A-Za-z0-9_])' : ''
  const suffix = ASCII_WORD_CHAR.test(alias[alias.length - 1] ?? '')
    ? SCALE_ADJACENT_TERMS.has(term)
      ? `(?:${SCALE_VALUE_SUFFIX}|(?![A-Za-z0-9_]))`
      : '(?![A-Za-z0-9_])'
    : ''
  return `${prefix}${escaped}${suffix}`
}

const SCALE_PREFIX_PATTERN = new RegExp(
  `^(${[...SCALE_ADJACENT_TERMS]
    .flatMap((term) => TERM_ALIASES[term])
    .map(escapeRegex)
    .join('|')})`,
)

const ALIAS_TO_TERM = new Map<string, GlossaryTermId>()
const ALL_ALIASES: { alias: string; term: GlossaryTermId }[] = []

for (const term of GLOSSARY_TERM_IDS) {
  for (const alias of TERM_ALIASES[term]) {
    ALIAS_TO_TERM.set(alias, term)
    ALL_ALIASES.push({ alias, term })
  }
}

ALL_ALIASES.sort((a, b) => b.alias.length - a.alias.length)

const GLOSSARY_PATTERN = new RegExp(
  ALL_ALIASES.map(({ alias, term }) => buildPattern(alias, term)).join('|'),
  'g',
)

function resolveGlossaryTerm(matched: string): GlossaryTermId | undefined {
  const direct = ALIAS_TO_TERM.get(matched)
  if (direct) return direct
  const scalePrefix = SCALE_PREFIX_PATTERN.exec(matched)?.[1]
  return scalePrefix ? ALIAS_TO_TERM.get(scalePrefix) : undefined
}

/**
 * Splits plain text into interleaved prose and matched glossary term segments.
 * Longest aliases match first and Latin abbreviations require ASCII boundaries.
 */
export function tokenizeGlossaryTerms(
  text: string,
  allowedTerms?: ReadonlySet<GlossaryTermId>,
): readonly GlossarySegment[] {
  if (!text) return []
  GLOSSARY_PATTERN.lastIndex = 0

  const segments: GlossarySegment[] = []
  let cursor = 0
  let match: RegExpExecArray | null

  while ((match = GLOSSARY_PATTERN.exec(text)) !== null) {
    const value = match[0]
    const term = resolveGlossaryTerm(value)
    if (!term || (allowedTerms && !allowedTerms.has(term))) continue

    if (match.index > cursor) {
      segments.push({ type: 'text', value: text.slice(cursor, match.index) })
    }
    segments.push({ type: 'term', term, value })
    cursor = match.index + value.length
  }

  if (cursor === 0) return [{ type: 'text', value: text }]
  if (cursor < text.length) {
    segments.push({ type: 'text', value: text.slice(cursor) })
  }
  return segments
}
