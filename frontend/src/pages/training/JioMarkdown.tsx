import {
  Children,
  Fragment,
  type ComponentProps,
  type MouseEvent,
  createContext,
  isValidElement,
  memo,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  defaultRehypePlugins,
  Streamdown,
  type Components,
  type ExtraProps,
  type HighlightResult,
} from 'streamdown'
import { createMathPlugin } from '@streamdown/math'
import remarkGfm from 'remark-gfm'
import supersub from 'remark-supersub'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import { Link, useInRouterContext } from 'react-router'
import { useTranslation } from 'react-i18next'
import { JioContext } from '@/shared/jio/context'
import { getLocale } from '@/shared/i18n/i18n'
import { Skeleton } from '@/shared/ui/Skeleton'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { useExerciseMatcher } from '@/shared/ui/glossary/ExerciseIndexContext'
import type { ExerciseNameMatcher } from '@/shared/ui/glossary/exerciseMatcher'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { isGlossaryTermId } from '@/shared/ui/glossary/terms'
import { JioCopyButton } from './JioCopyButton'
import { createMarkdownBuffer, type PendingStructure } from './markdownStream'
import { codeHighlighter, codeTokenKind } from './markdownCode'
import {
  rehypeFootnoteScope,
  rehypeGlossaryTerms,
  remarkRestoreEscapes,
  remarkSafeHtml,
} from './markdownPlugins'
import styles from './JioReply.module.css'

type MarkdownNode = {
  properties: Record<string, unknown>
  children: { type?: string; tagName?: string }[]
}

const math = createMathPlugin({ singleDollarTextMath: true, errorColor: 'var(--muted)' })
// KaTeX's trust default is false; keep that boundary explicit for AI-generated input.
if (Array.isArray(math.rehypePlugin))
  math.rehypePlugin = [
    math.rehypePlugin[0],
    { errorColor: 'var(--muted)', trust: false, strict: 'ignore', maxExpand: 1000 },
  ]
const plugins = { math, code: codeHighlighter }
const remarkPlugins: ComponentProps<typeof Streamdown>['remarkPlugins'] = [
  [remarkGfm, { singleTilde: false }],
  supersub,
  remarkRestoreEscapes,
  remarkSafeHtml,
]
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
// Raw model HTML is allowlisted and stripped of attributes by remarkSafeHtml first.
const sanitize: NonNullable<ComponentProps<typeof Streamdown>['rehypePlugins']>[number] = [
  rehypeSanitize,
  {
    ...defaultSchema,
    clobberPrefix: '',
    tagNames: [...(defaultSchema.tagNames ?? []), 'mark'],
    attributes: {
      ...defaultSchema.attributes,
      code: [['className', /^language-./, 'math-inline', 'math-display']],
    },
  },
]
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

function InlineCode({ children, className }: ComponentProps<'code'> & ExtraProps) {
  const pending = useContext(PendingContext)
  const structure = pending.get(contentText(children).trim())
  return structure?.inline ? (
    <StructureSkeleton structure={structure} />
  ) : (
    <code className={className}>{children}</code>
  )
}

function CodeBlock({ children }: ComponentProps<'pre'> & ExtraProps) {
  const { t } = useTranslation('jio')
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
        <span>{language || t(($) => $.plainText)}</span>
        <JioCopyButton text={source} code />
      </div>
      <pre tabIndex={0}>
        <HighlightedCode source={source} language={language} />
      </pre>
    </div>
  )
}

function HighlightedCode({ source, language }: { source: string; language: string }) {
  const supported = !!language && codeHighlighter.supportsLanguage(language)
  const [highlight, setHighlight] = useState(() => ({
    source,
    language,
    result: supported
      ? codeHighlighter.highlight({ code: source, language, themes: codeHighlighter.getThemes() })
      : null,
  }))
  useEffect(() => {
    if (!supported) return
    let active = true
    const accept = (result: HighlightResult) => {
      if (active) setHighlight({ source, language, result })
    }
    const cached = codeHighlighter.highlight(
      { code: source, language, themes: codeHighlighter.getThemes() },
      accept,
    )
    if (cached) accept(cached)
    return () => {
      active = false
    }
  }, [source, language, supported])
  const result =
    highlight.source === source && highlight.language === language ? highlight.result : null
  return (
    <code className={styles.codeContent}>
      {result
        ? result.tokens.map((line, row) => (
            <Fragment key={row}>
              {row > 0 ? '\n' : ''}
              {line.map((token, index) => (
                <span
                  key={index}
                  data-syntax={codeTokenKind(token.htmlStyle?.color ?? token.color)}
                >
                  {token.content}
                </span>
              ))}
            </Fragment>
          ))
        : source}
    </code>
  )
}

function MarkdownLink({
  href,
  children,
  title,
  id,
  node,
  'aria-describedby': describedBy,
  'aria-label': label,
}: ComponentProps<'a'> & ExtraProps) {
  const inRouter = useInRouterContext()
  const jio = useContext(JioContext)
  if (!href) return <span>{children}</span>
  const markdown = node as unknown as MarkdownNode | undefined
  const external = /^https?:\/\//i.test(href)
  const internal = /^\/(?!\/)/.test(href)
  const textLink =
    markdown?.properties.dataFootnoteRef == null &&
    markdown?.properties.dataFootnoteBackref == null &&
    !markdown?.children.some((child) => child.type === 'element' && child.tagName === 'img')
  const content = (
    <>
      {textLink && (
        <svg
          className={styles.linkIcon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="12" cy="12" r="9" />
          <ellipse cx="12" cy="12" rx="4" ry="9" />
          <path d="M3 12h18M5 6.5c4.5 2 9.5 2 14 0M5 17.5c4.5-2 9.5-2 14 0" />
        </svg>
      )}
      {children}
    </>
  )
  const sharedProps = {
    className: textLink ? styles.textLink : undefined,
    title,
    id,
    'aria-describedby': describedBy,
    'aria-label': label,
    'data-footnote-ref': markdown?.properties.dataFootnoteRef != null || undefined,
    'data-footnote-backref': markdown?.properties.dataFootnoteBackref != null || undefined,
  }
  if (internal && inRouter) {
    return (
      <Link
        to={href}
        {...sharedProps}
        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
          if (
            !event.defaultPrevented &&
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            jio?.close()
          }
        }}
      >
        {content}
      </Link>
    )
  }
  return (
    <a
      href={href}
      {...sharedProps}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      onClick={(event) => {
        if (!href.startsWith('#')) return
        const target = document.getElementById(href.slice(1))
        if (!target) return
        event.preventDefault()
        target.scrollIntoView({ block: 'nearest' })
        target.focus({ preventScroll: true })
      }}
    >
      {content}
    </a>
  )
}

export function MarkdownImage({ alt, src, title }: ComponentProps<'img'> & ExtraProps) {
  const { t } = useTranslation('jio')
  const [failed, setFailed] = useState<string>()
  const viewer = useRef<HTMLDialogElement>(null)
  const label = alt || t(($) => $.image)
  return !src || failed === src ? (
    <span
      className={styles.imageFallback}
      role="img"
      aria-label={t(($) => $.imageFailed) + (getLocale() === 'zh-CN' ? '：' : ': ') + label}
    >
      {t(($) => $.imageFailed)} · {label}
    </span>
  ) : (
    <span className={styles.imagePreview}>
      <button
        type="button"
        className={styles.imageOpen}
        aria-label={t(($) => $.openImage)}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          viewer.current?.showModal()
        }}
      >
        <img
          alt={alt ?? ''}
          src={src}
          title={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
        />
      </button>
      <ImageViewer
        ref={viewer}
        src={src}
        alt={label}
        closeLabel={t(($) => $.closeImage)}
        referrerPolicy="no-referrer"
        contained
      />
    </span>
  )
}

function safeUrl(url: string) {
  const value = url.trim()
  return /^(?:https?:\/\/|mailto:|\/(?!\/)|#)/i.test(value) ? value : ''
}

const components: Components = {
  pre: CodeBlock,
  code: InlineCode,
  inlineCode: InlineCode,
  a: MarkdownLink,
  img: MarkdownImage,
  strong: ({ children }) => <strong>{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  del: ({ children }) => <del>{children}</del>,
  h1: ({ children, id }) => <h1 id={id}>{children}</h1>,
  h2: ({ children, id }) => <h2 id={id}>{children}</h2>,
  h3: ({ children, id }) => <h3 id={id}>{children}</h3>,
  h4: ({ children, id }) => <h4 id={id}>{children}</h4>,
  h5: ({ children, id }) => <h5 id={id}>{children}</h5>,
  h6: ({ children, id }) => <h6 id={id}>{children}</h6>,
  p: ({ children }) => <p>{children}</p>,
  ul: ({ children, className }) => (
    <ul className={className?.includes('contains-task-list') ? styles.taskList : undefined}>
      {children}
    </ul>
  ),
  ol: ({ children, start }) => <ol start={start}>{children}</ol>,
  li: ({ children, id, className }) => (
    <li
      id={id}
      tabIndex={id ? -1 : undefined}
      className={className?.includes('task-list-item') ? styles.taskItem : undefined}
    >
      {children}
    </li>
  ),
  input: ({ checked }) => (
    <span className={styles.taskCheckbox}>
      <input type="checkbox" checked={Boolean(checked)} disabled />
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M2.4 10.7c1.3.3 2.8 1.5 4.1 2.8l2.2 2.3C12 11.2 16.6 5.6 20.8 2.3l1.8-.8.4 3.4c-3.5 3.5-6.7 7.4-9.5 11.4l-3.3 3.3c-.4.7-1.2 1-1.8.5-1.6-1.3-3.6-4.8-5-7.1l-.9-2.3Z" />
        <path d="M12.1 17.1c2.5-3.9 5.6-7.9 8.8-10.8-2.5 3.4-5.1 7.2-7.6 10.9l-2 2.8Z" />
      </svg>
    </span>
  ),
  blockquote: ({ children }) => <blockquote>{children}</blockquote>,
  hr: () => <hr />,
  sup: ({ children }) => <sup>{children}</sup>,
  sub: ({ children }) => <sub>{children}</sub>,
  section: ({ children, node }) => {
    const markdown = node as unknown as MarkdownNode | undefined
    return (
      <section data-footnotes={markdown?.properties.dataFootnotes != null || undefined}>
        {children}
      </section>
    )
  },
  table: ({ children }) => (
    <div className={styles.tableScroll} tabIndex={0} data-scrollbar="visible">
      <table>{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead>{children}</thead>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => <tr>{children}</tr>,
  th: ({ children, style, align }) => (
    <th data-align={style?.textAlign ?? align ?? undefined}>{children}</th>
  ),
  td: ({ children, style, align }) => (
    <td data-align={style?.textAlign ?? align ?? undefined}>{children}</td>
  ),
  details: ({ children }) => <details className={styles.details}>{children}</details>,
  summary: ({ children }) => <summary>{children}</summary>,
  mark: ({ children }) => <mark>{children}</mark>,
  kbd: ({ children }) => <kbd>{children}</kbd>,
  abbr: ({ children, node }) => {
    const props = (node as unknown as MarkdownNode | undefined)?.properties
    const term = props?.dataGlossaryTerm
    if (typeof term === 'string' && isGlossaryTermId(term)) {
      return <GlossaryTerm term={term}>{children}</GlossaryTerm>
    }
    const exerciseId = props?.dataExerciseTerm
    if (typeof exerciseId === 'string' && exerciseId) {
      return <ExerciseTerm exerciseId={exerciseId}>{children}</ExerciseTerm>
    }
    return <abbr>{children}</abbr>
  },
  br: () => <br />,
}

export const JioMarkdown = memo(function JioMarkdown({
  text,
  streaming = false,
  animate = false,
  compact = false,
  tone = 'default',
  exerciseMatcher,
  onRendered,
}: {
  text: string
  streaming?: boolean
  animate?: boolean
  compact?: boolean
  tone?: 'default' | 'secondary' | 'muted'
  exerciseMatcher?: ExerciseNameMatcher | null
  onRendered?: () => void
}) {
  const [prepare] = useState(createMarkdownBuffer)
  const { t } = useTranslation('jio')
  const id = useId()
  const contextExerciseMatcher = useExerciseMatcher()
  const resolvedMatcher = exerciseMatcher === undefined ? contextExerciseMatcher : exerciseMatcher
  const footnotes = useMemo(
    () => ({
      clobberPrefix: 'jio-' + id.replace(/[^a-z0-9_-]/gi, '') + '-',
      footnoteLabel: t(($) => $.footnotes),
      footnoteBackLabel: t(($) => $.footnoteBackLabel),
      footnoteBackContent: t(($) => $.footnoteBack),
    }),
    [id, t],
  )
  const rehypePlugins = useMemo<ComponentProps<typeof Streamdown>['rehypePlugins']>(
    () => [
      rehypeRaw,
      sanitize,
      defaultRehypePlugins.harden,
      [rehypeFootnoteScope, { prefix: footnotes.clobberPrefix }],
      [rehypeGlossaryTerms, { exerciseMatcher: resolvedMatcher }],
    ],
    [footnotes, resolvedMatcher],
  )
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
        data-tone={tone !== 'default' ? tone : undefined}
        onAnimationEnd={(event) => {
          if (event.target instanceof HTMLElement && event.target.hasAttribute('data-sd-animate'))
            event.target.dataset.jioSettled = ''
        }}
      >
        <Streamdown
          components={components}
          plugins={plugins}
          rehypePlugins={rehypePlugins}
          remarkPlugins={remarkPlugins}
          remarkRehypeOptions={footnotes}
          remend={remend}
          mode={streaming ? 'streaming' : 'static'}
          isAnimating={streaming}
          animated={fade}
          controls={false}
          linkSafety={noLinkModal}
          urlTransform={safeUrl}
        >
          {prepared.text}
        </Streamdown>
      </div>
    </PendingContext.Provider>
  )
})
