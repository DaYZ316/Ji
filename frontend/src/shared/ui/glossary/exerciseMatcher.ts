import type { ExerciseIndexItem } from '@/shared/exercises/api'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'

export type ContextExercise = {
  id: string
  name: string
  snapshot?: ExerciseSnapshot
}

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

const CHINESE_MODIFIERS = [
  '固定器械',
  '弹力带',
  '史密斯',
  '龙门架',
  '中握距',
  '窄握距',
  '宽握距',
  '杠铃',
  '哑铃',
  '壶铃',
  '绳索',
  '器械',
  '自重',
  '曲杆',
  'T杠',
  '高位',
  '低位',
  '单臂',
  '双臂',
  '助力',
  '辅助',
  '俯身',
  '坐姿',
  '站姿',
  '仰卧',
  '俯卧',
  '跪姿',
  '平板',
  '上斜',
  '下斜',
  '宽握',
  '窄握',
  '反握',
  '正握',
  '对握',
  '窄距',
  '宽距',
] as const

const TWO_CHAR_MOVEMENT_ALLOWLIST = new Set([
  '引体',
  '面拉',
  '卧推',
  '深蹲',
  '硬拉',
  '划船',
  '推举',
  '飞鸟',
  '弯举',
  '平举',
  '推胸',
  '提踵',
  '卷腹',
  '臀桥',
  '挺身',
  '夹胸',
  '耸肩',
  '下压',
  '腿举',
  '战绳',
  '跳绳',
  '高翻',
  '抓举',
  '挺举',
])

function createNode(): TrieNode {
  return { children: new Map(), match: null }
}

function isCandidateAllowed(value: string): boolean {
  if (!value) return false
  if (PURE_ASCII_PATTERN.test(value)) return value.length >= 3
  return value.length >= 2
}

function isDerivedCandidateAllowed(value: string): boolean {
  if (!isCandidateAllowed(value)) return false
  if (PURE_ASCII_PATTERN.test(value)) return value.length >= 3
  if (value.length === 2) return TWO_CHAR_MOVEMENT_ALLOWLIST.has(value)
  return true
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

function buildMatcherFromRoot(root: TrieNode): ExerciseNameMatcher {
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

function stripParenthetical(value: string): string {
  return value
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+-\s+[^-]+$/g, '')
    .trim()
}

function parseLeadingChineseModifiers(value: string): { modifiers: string[]; tail: string } {
  const modifiers: string[] = []
  let rest = value

  while (rest.length > 2) {
    let matched: string | undefined
    for (const prefix of CHINESE_MODIFIERS) {
      if (rest.startsWith(prefix) && rest.length - prefix.length >= 2) {
        matched = prefix
        break
      }
    }
    if (!matched) break
    modifiers.push(matched)
    rest = rest.slice(matched.length)
  }

  return { modifiers, tail: rest }
}

/**
 * Generates deterministic word-order swaps and modifier-trimmed short forms
 * for an exercise name inside a bounded workout/plan context.
 */
export function deriveContextExerciseVariants(name: string): readonly string[] {
  const trimmed = name.trim()
  if (!trimmed) return []

  const seeds = new Set<string>([trimmed])
  const base = stripParenthetical(trimmed)
  if (base) seeds.add(base)

  const expanded = new Set<string>()
  const addWithPullupShort = (candidate: string) => {
    const clean = candidate.trim()
    if (!clean) return
    expanded.add(clean)
    if (clean.endsWith('引体向上') && clean.length >= 4) {
      expanded.add(clean.slice(0, -2))
    }
  }

  for (const seed of seeds) {
    addWithPullupShort(seed)
    if (PURE_ASCII_PATTERN.test(seed)) continue

    const { modifiers, tail } = parseLeadingChineseModifiers(seed)
    if (modifiers.length === 0) continue

    // Adjacent modifier swaps (e.g., 俯身 + 杠铃 + 划船 -> 杠铃俯身划船)
    for (let k = 0; k < modifiers.length - 1; k++) {
      const swapped = [...modifiers]
      const temp = swapped[k]
      swapped[k] = swapped[k + 1]
      swapped[k + 1] = temp
      addWithPullupShort(swapped.join('') + tail)
    }

    // Single modifier drop (e.g., 俯身杠铃划船 -> 杠铃划船 / 俯身划船)
    for (let drop = 0; drop < modifiers.length; drop++) {
      addWithPullupShort(modifiers.filter((_, index) => index !== drop).join('') + tail)
    }

    // Progressive prefix drop down to core movement
    for (let start = 1; start <= modifiers.length; start++) {
      addWithPullupShort(modifiers.slice(start).join('') + tail)
    }
  }

  const result: string[] = []
  for (const candidate of expanded) {
    if (candidate !== trimmed && isDerivedCandidateAllowed(candidate)) {
      result.push(candidate)
    }
  }
  return result
}

function collectContextExactNames(item: ContextExercise): string[] {
  const raw = [
    item.name,
    item.snapshot?.name,
    item.snapshot?.englishName,
    item.snapshot?.translations?.['zh-CN']?.name,
    item.snapshot?.translations?.en?.name,
  ]
  const seen = new Set<string>()
  for (const value of raw) {
    const clean = value?.trim()
    if (clean) seen.add(clean)
  }
  return [...seen]
}

function registerGlobalItems(root: TrieNode, items: readonly ExerciseIndexItem[]): void {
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
  registerGlobalItems(root, items)
  return buildMatcherFromRoot(root)
}

/**
 * Builds a context-anchored matcher combining exact global entries with unique
 * derived variants (word-order swaps & trimmed modifiers) from contextExercises.
 * Priority: context exact names > global exact names/aliases > unique context variants.
 */
export function createScopedExerciseMatcher(
  globalItems: readonly ExerciseIndexItem[],
  contextExercises: readonly ContextExercise[],
): ExerciseNameMatcher {
  if (!globalItems.length && !contextExercises.length) {
    return {
      tokenize: (text) => (text ? [{ type: 'text', value: text }] : []),
    }
  }

  const root = createNode()

  // 1. Exact names of exercises present in this plan/workout context take top priority.
  for (const item of contextExercises) {
    for (const name of collectContextExactNames(item)) {
      insertCandidate(root, name, item.id)
    }
  }

  // 2. Global exact names & aliases.
  registerGlobalItems(root, globalItems)

  // 3. Derived variants that map uniquely (size === 1) within this context.
  const variantOwners = new Map<string, { ids: Set<string>; forms: Set<string> }>()
  for (const item of contextExercises) {
    for (const exactName of collectContextExactNames(item)) {
      for (const variant of deriveContextExerciseVariants(exactName)) {
        const key = variant.toLowerCase()
        let entry = variantOwners.get(key)
        if (!entry) {
          entry = { ids: new Set(), forms: new Set() }
          variantOwners.set(key, entry)
        }
        entry.ids.add(item.id)
        entry.forms.add(variant)
      }
    }
  }

  for (const entry of variantOwners.values()) {
    if (entry.ids.size !== 1) continue
    const [exerciseId] = entry.ids
    for (const form of entry.forms) {
      insertCandidate(root, form, exerciseId)
    }
  }

  return buildMatcherFromRoot(root)
}
