import type { ExerciseNameMatcher } from '@/shared/ui/glossary/exerciseMatcher'
import { tokenizeGlossaryTerms } from '@/shared/ui/glossary/terms'
import { escapedCaret, escapedTilde } from './markdownStream'

type Node = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: Node[]
}

const htmlTags = new Set(['details', 'summary', 'sup', 'sub', 'mark', 'kbd', 'br'])

export function remarkRestoreEscapes() {
  return (tree: Node) => {
    function walk(node: Node) {
      if (node.type === 'text' && node.value)
        node.value = node.value.replaceAll(escapedCaret, '^').replaceAll(escapedTilde, '~')
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}

/** Only the explicitly supported model HTML reaches rehype-raw; attributes never do. */
export function remarkSafeHtml() {
  return (tree: Node) => {
    function walk(node: Node) {
      if (node.type === 'html' && node.value) {
        node.value = node.value.replace(
          /<(\/?)([a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*?>/gi,
          (tag: string, closing: string, name: string) =>
            htmlTags.has(name.toLowerCase())
              ? `<${closing}${name.toLowerCase()}>`
              : tag.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        )
      }
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}

/** Also scope the fixed footnote-label ID emitted by remark-rehype. */
export function rehypeFootnoteScope({ prefix }: { prefix: string }) {
  return (tree: Node) => {
    function walk(node: Node) {
      const props = node.properties
      if (props) {
        if (props.id === 'footnote-label') props.id = prefix + 'footnote-label'
        if (props.ariaDescribedBy === 'footnote-label')
          props.ariaDescribedBy = prefix + 'footnote-label'
        if (Array.isArray(props.ariaDescribedBy))
          props.ariaDescribedBy = props.ariaDescribedBy.map((id: unknown) =>
            id === 'footnote-label' ? prefix + id : id,
          )
      }
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}

const GLOSSARY_SKIP_TAGS = new Set([
  'a',
  'button',
  'code',
  'pre',
  'kbd',
  'math',
  'svg',
  'script',
  'style',
  'summary',
  'abbr',
])

function hasMathClass(className: unknown): boolean {
  const tokens = Array.isArray(className)
    ? className
    : typeof className === 'string'
      ? className.split(/\s+/)
      : []
  return tokens.some(
    (token) =>
      typeof token === 'string' &&
      (token === 'katex' ||
        token.startsWith('katex-') ||
        token === 'math' ||
        token.startsWith('math-')),
  )
}

/** Wraps recognized fitness/nutrition terms and exercise names in safe <abbr> nodes outside code, links, and math. */
export function rehypeGlossaryTerms(options?: { exerciseMatcher?: ExerciseNameMatcher | null }) {
  const exerciseMatcher = options?.exerciseMatcher ?? null
  return (tree: Node) => {
    function walk(node: Node) {
      if (node.tagName && GLOSSARY_SKIP_TAGS.has(node.tagName.toLowerCase())) return
      if (hasMathClass(node.properties?.className)) return
      if (!node.children || node.children.length === 0) return

      const nextChildren: Node[] = []
      let changed = false

      for (const child of node.children) {
        if (child.type === 'text' && child.value) {
          const segments = tokenizeGlossaryTerms(child.value)
          const hasTerm = segments.some((segment) => segment.type === 'term')
          if (!hasTerm && !exerciseMatcher) {
            nextChildren.push(child)
            continue
          }

          let childChanged = hasTerm
          const childNodes: Node[] = []

          for (const segment of segments) {
            if (segment.type === 'term') {
              childNodes.push({
                type: 'element',
                tagName: 'abbr',
                properties: { dataGlossaryTerm: segment.term },
                children: [{ type: 'text', value: segment.value }],
              })
            } else if (exerciseMatcher) {
              const exSegments = exerciseMatcher.tokenize(segment.value)
              for (const exSeg of exSegments) {
                if (exSeg.type === 'exercise') {
                  childChanged = true
                  childNodes.push({
                    type: 'element',
                    tagName: 'abbr',
                    properties: { dataExerciseTerm: exSeg.exerciseId },
                    children: [{ type: 'text', value: exSeg.value }],
                  })
                } else {
                  childNodes.push({ type: 'text', value: exSeg.value })
                }
              }
            } else {
              childNodes.push({ type: 'text', value: segment.value })
            }
          }

          if (childChanged) {
            changed = true
            nextChildren.push(...childNodes)
          } else {
            nextChildren.push(child)
          }
        } else {
          walk(child)
          nextChildren.push(child)
        }
      }

      if (changed) node.children = nextChildren
    }

    walk(tree)
  }
}
