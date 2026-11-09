import { memo, useEffect, useMemo, useRef } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remend from 'remend'
import { useStreamingReply } from './useStreamingReply'
import { JioReplyText } from './JioReplyText'
import { ReplyProgress, ReplyWriting, replyTextPlugin } from './replyTextPlugin'
import styles from './JioReply.module.css'

const plugins = [remarkGfm]
const textPlugins = [replyTextPlugin]
const components: Components = {
  span: ({ children }) =>
    typeof children === 'string' ? <JioReplyText text={children} /> : <span>{children}</span>,
  a: ({ href, children }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  table: ({ children }) => (
    <div className={styles.tableScroll} tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  // Keep generated remote images as links instead of loading them on every streaming update.
  img: ({ src, alt }) =>
    typeof src === 'string' && src ? (
      <a href={src} target="_blank" rel="noopener noreferrer">
        {alt || src}
      </a>
    ) : (
      <span>{alt}</span>
    ),
}

const ReplyMarkdown = memo(function ReplyMarkdown({
  content,
  writing,
  onProgress,
}: {
  content: string
  writing: boolean
  onProgress?: () => void
}) {
  return (
    <ReplyProgress value={onProgress}>
      <ReplyWriting value={writing}>
        <Markdown
          remarkPlugins={plugins}
          rehypePlugins={textPlugins}
          components={components}
          skipHtml
        >
          {content}
        </Markdown>
      </ReplyWriting>
    </ReplyProgress>
  )
})

export const JioReply = memo(function JioReply({
  text,
  streaming = false,
  active = true,
  interrupted = false,
  onProgress,
}: {
  text: string
  streaming?: boolean
  active?: boolean
  interrupted?: boolean
  onProgress?: () => void
}) {
  const { visible, animate } = useStreamingReply(text, streaming, active, interrupted)
  const previous = useRef(visible)
  const revealing = streaming || visible !== text
  const content = useMemo(
    () =>
      revealing && !interrupted
        ? remend(visible, { linkMode: 'text-only', katex: false })
        : visible,
    [visible, revealing, interrupted],
  )

  useEffect(() => {
    if (previous.current !== visible) {
      previous.current = visible
      onProgress?.()
    }
  }, [visible, onProgress])

  return (
    <div className={styles.reply}>
      <ReplyMarkdown content={content} writing={animate} onProgress={onProgress} />
    </div>
  )
})
