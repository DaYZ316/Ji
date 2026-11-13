import {
  Children,
  createContext,
  isValidElement,
  memo,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { Streamdown, defaultRehypePlugins } from 'streamdown'
import { createMathPlugin } from '@streamdown/math'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/shared/ui/Skeleton'
import { JioCopyButton } from './JioCopyButton'
import { createMarkdownBuffer, type PendingStructure } from './markdownStream'
import styles from './JioReply.module.css'

const math = createMathPlugin({ singleDollarTextMath: true, errorColor: 'var(--muted)' })
// KaTeX's trust default is false; keep that boundary explicit for AI-generated input.
if (Array.isArray(math.rehypePlugin))
  math.rehypePlugin = [
    math.rehypePlugin[0],
    { errorColor: 'var(--muted)', trust: false, strict: 'ignore', maxExpand: 1000 },
  ]
const plugins = { math }
const remend = { katex: false, linkMode: 'text-only' as const }
const fade = {
  animation: 'fadeIn',
  sep: 'word' as const,
  duration: 160,
  easing: 'ease-out',
  stagger: 0,
  maxBacklogMs: 0,
}
const noLinkModal = { enabled: false }
// Do not parse model-provided HTML; keep the sanitizer for generated Markdown nodes.
const rehypePlugins = Object.entries(defaultRehypePlugins)
  .filter(([name]) => name !== 'raw')
  .map(([, plugin]) => plugin)
const emptyPending: ReadonlyMap<string, PendingStructure> = new Map()
const PendingContext = createContext(emptyPending)

function contentText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (isValidElement<{ children?: ReactNode }>(child)) return contentText(child.props.children)
      return ''
    })
    .join('')
}

function StructureSkeleton({ structure }: { structure: PendingStructure }) {
  const { t } = useTranslation('jio')
  const label = t(($) => $.structureLoading[structure.kind])
  if (structure.inline)
    return (
      <span className={styles.inlineSkeleton} role="status" aria-busy="true" aria-label={label}>
        <Skeleton />
      </span>
    )
  return (
    <div
      className={styles.structureSkeleton}
      data-kind={structure.kind}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <span className={styles.structureLabel}>{label}</span>
      <div className={styles.skeletonLines} aria-hidden="true">
        {Array.from({ length: structure.kind === 'math' ? 2 : 3 }, (_, row) => (
          <div key={row}>
            {Array.from({ length: structure.kind === 'table' ? 3 : 1 }, (_, column) => (
              <Skeleton key={column} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function InlineCode({ children, className }: ComponentProps<'code'>) {
  const pending = useContext(PendingContext)
  const structure = pending.get(contentText(children).trim())
  return structure?.inline ? (
    <StructureSkeleton structure={structure} />
  ) : (
    <code className={className}>{children}</code>
  )
}

function CodeBlock({ children }: ComponentProps<'pre'>) {
  const pending = useContext(PendingContext)
  const code = Children.toArray(children).find((child) => isValidElement(child))
  const props = isValidElement<{ className?: string; children?: ReactNode }>(code)
    ? code.props
    : undefined
  const source = contentText(props?.children ?? children).replace(/\n$/, '')
  const structure = pending.get(source.trim())
  if (props?.className === 'language-ji-pending' && structure)
    return <StructureSkeleton structure={structure} />
  const language = props?.className?.replace(/^language-/, '') ?? ''
  return (
    <div className={styles.codeBlock}>
      <div className={styles.codeHeader}>
        <span>{language}</span>
        <JioCopyButton text={source} code />
      </div>
      <pre tabIndex={0}>
        <code>{source}</code>
      </pre>
    </div>
  )
}

function MarkdownLink({ href, children, title }: ComponentProps<'a'>) {
  if (!href) return <span>{children}</span>
  const external = /^https?:\/\//i.test(href)
  return (
    <a
      href={href}
      title={title}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      {children}
    </a>
  )
}

function MarkdownImage({ alt, src }: ComponentProps<'img'>) {
  return <img alt={alt ?? ''} src={src} loading="lazy" referrerPolicy="no-referrer" />
}

function safeUrl(url: string) {
  const value = url.trim()
  return /^(?:https?:\/\/|mailto:|\/(?!\/)|#)/i.test(value) ? value : ''
}

const components = {
  pre: CodeBlock,
  code: InlineCode,
  inlineCode: InlineCode,
  a: MarkdownLink,
  img: MarkdownImage,
}

export const JioMarkdown = memo(function JioMarkdown({
  text,
  streaming = false,
  animate = false,
  compact = false,
  onRendered,
}: {
  text: string
  streaming?: boolean
  animate?: boolean
  compact?: boolean
  onRendered?: () => void
}) {
  const [prepare] = useState(createMarkdownBuffer)
  const host = useRef<HTMLDivElement>(null)
  const prepared = useMemo(() => prepare(text, streaming), [prepare, text, streaming])
  useLayoutEffect(() => {
    if (!animate)
      host.current?.querySelectorAll<HTMLElement>('[data-sd-animate]').forEach((node) => {
        node.dataset.jioSettled = ''
      })
    onRendered?.()
  }, [text, streaming, animate, onRendered])
  return (
    <PendingContext.Provider value={prepared.pending.size ? prepared.pending : emptyPending}>
      <div
        ref={host}
        className={styles.markdown}
        data-animate={animate || undefined}
        data-compact={compact || undefined}
        onAnimationEnd={(event) => {
          if (event.target instanceof HTMLElement && event.target.hasAttribute('data-sd-animate'))
            event.target.dataset.jioSettled = ''
        }}
      >
        <Streamdown
          components={components}
          plugins={plugins}
          rehypePlugins={rehypePlugins}
          remend={remend}
          mode={streaming ? 'streaming' : 'static'}
          isAnimating={streaming}
          animated={fade}
          controls={false}
          linkSafety={noLinkModal}
          skipHtml
          urlTransform={safeUrl}
        >
          {prepared.text}
        </Streamdown>
      </div>
    </PendingContext.Provider>
  )
})
