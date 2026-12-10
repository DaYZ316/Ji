import type { ExerciseIndexItem } from '@/shared/exercises/api'

export type ExerciseTextSegment =
  { type: 'text'; value: string } | { type: 'exercise'; exerciseId: string; value: string }

export type ExerciseNameMatcher = {
  tokenize: (text: string) => readonly ExerciseTextSegment[]
}

type TerminalMatch = {
  exerciseId: string
  requireCapitalized: boolean
}

type TrieNode = {
  children: Map<string, TrieNode>
  match: TerminalMatch | null
}

// eslint-disable-next-line no-control-regex
const PURE_ASCII_PATTERN = /^[\x00-\x7F]+$/
const SINGLE_ASCII_WORD_PATTERN = /^[A-Za-z]+$/
const ASCII_WORD_CHAR = /[A-Za-z0-9_]/

function createNode(): TrieNode {
  return { children: new Map(), match: null }
}

function isCandidateAllowed(value: string): boolean {
  if (!value) return false
  if (PURE_ASCII_PATTERN.test(value)) return value.length >= 3
  return value.length >= 2
}

function insertCandidate(root: TrieNode, raw: string, exerciseId: string): void {
  const value = raw.trim()
  if (!isCandidateAllowed(value)) return

  const requireCapitalized = SINGLE_ASCII_WORD_PATTERN.test(value)
  const lowered = value.toLowerCase()
  let node = root
  for (let i = 0; i < lowered.length; i++) {
    const ch = lowered[i]
    let next = node.children.get(ch)
    if (!next) {
      next = createNode()
      node.children.set(ch, next)
    }
    node = next
  }

  if (!node.match) {
    node.match = { exerciseId, requireCapitalized }
  }
}

function isAsciiWordBoundaryValid(text: string, start: number, end: number): boolean {
  const first = text[start]
  const last = text[end - 1]
  if (first && ASCII_WORD_CHAR.test(first)) {
    if (start > 0 && ASCII_WORD_CHAR.test(text[start - 1])) return false
  }
  if (last && ASCII_WORD_CHAR.test(last)) {
    if (end < text.length && ASCII_WORD_CHAR.test(text[end])) return false
  }
  return true
}

/**
 * Builds a longest-match-first Trie tokenizer for official and personal exercise names.
 * Priority: official names > custom names > official aliases > custom aliases.
 */
export function createExerciseNameMatcher(
  items: readonly ExerciseIndexItem[],
): ExerciseNameMatcher {
  if (!items.length) {
    return {
      tokenize: (text) => (text ? [{ type: 'text', value: text }] : []),
    }
  }

  const root = createNode()
  const official = items.filter((item) => item.origin === 'SYSTEM')
  const custom = items.filter((item) => item.origin === 'CUSTOM')

  for (const item of official) {
    for (const name of item.names) insertCandidate(root, name, item.id)
  }
  for (const item of custom) {
    for (const name of item.names) insertCandidate(root, name, item.id)
  }
  for (const item of official) {
    for (const alias of item.aliases) insertCandidate(root, alias, item.id)
  }
  for (const item of custom) {
    for (const alias of item.aliases) insertCandidate(root, alias, item.id)
  }

  return {
    tokenize(text: string): readonly ExerciseTextSegment[] {
      if (!text) return []

      const segments: ExerciseTextSegment[] = []
      let plainStart = 0
      let i = 0

      while (i < text.length) {
        let node: TrieNode | undefined = root
        let bestEnd = -1
        let bestId = ''

        for (let j = i; j < text.length; j++) {
          node = node.children.get(text[j].toLowerCase())
          if (!node) break
          const match = node.match
          if (!match) continue
          const end = j + 1
          if (!isAsciiWordBoundaryValid(text, i, end)) continue
          if (match.requireCapitalized && !(text[i] >= 'A' && text[i] <= 'Z')) continue
          bestEnd = end
          bestId = match.exerciseId
        }

        if (bestEnd > i) {
          if (i > plainStart) {
            segments.push({ type: 'text', value: text.slice(plainStart, i) })
          }
          segments.push({ type: 'exercise', exerciseId: bestId, value: text.slice(i, bestEnd) })
          i = bestEnd
          plainStart = bestEnd
        } else {
          i += 1
        }
      }

      if (plainStart === 0) return [{ type: 'text', value: text }]
      if (plainStart < text.length) {
        segments.push({ type: 'text', value: text.slice(plainStart) })
      }
      return segments
    },
  }
}
