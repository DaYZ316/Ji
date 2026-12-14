import { createCodePlugin } from '@streamdown/code'
import type { CodeHighlighterPlugin } from 'streamdown'

// Both themes reference Ji's live CSS variables, so switching theme needs no retokenization.
const theme = {
  name: 'ji-code',
  colors: { 'editor.background': 'var(--code-canvas)', 'editor.foreground': 'var(--ink)' },
  tokenColors: [
    { scope: ['keyword', 'storage'], settings: { foreground: 'var(--code-keyword)' } },
    {
      scope: ['keyword.operator', 'punctuation'],
      settings: { foreground: 'var(--code-operator)' },
    },
    {
      scope: ['entity.name.type', 'support.type', 'entity.name.tag'],
      settings: { foreground: 'var(--code-type)' },
    },
    {
      scope: ['entity.name.function', 'support.function'],
      settings: { foreground: 'var(--code-function)' },
    },
    { scope: ['string', 'constant.other.symbol'], settings: { foreground: 'var(--code-string)' } },
    {
      scope: ['constant.numeric', 'constant.language'],
      settings: { foreground: 'var(--code-number)' },
    },
    { scope: ['comment'], settings: { foreground: 'var(--code-comment)' } },
  ],
}

export const codeHighlighter: CodeHighlighterPlugin = createCodePlugin({ themes: [theme, theme] })

/** Only classify trusted highlighter output. Token HTML/style attributes are never forwarded. */
export function codeTokenKind(color?: string) {
  return /^var\(--code-(keyword|operator|type|function|string|number|comment)\)$/.exec(
    color ?? '',
  )?.[1]
}
