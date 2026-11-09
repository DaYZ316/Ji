import { memo, useContext, useLayoutEffect, useRef, useState } from 'react'
import { ReplyProgress, ReplyWriting } from './replyTextPlugin'
import { createReplyPainter } from './replyPainter'
import styles from './JioReply.module.css'

export const JioReplyText = memo(function JioReplyText({ text }: { text: string }) {
  const writing = useContext(ReplyWriting)
  const onProgress = useContext(ReplyProgress)
  return writing ? <AnimatedText text={text} onProgress={onProgress} /> : text
})

function writeText(node: HTMLSpanElement, text: string) {
  const child = node.firstChild
  if (child?.nodeType === Node.TEXT_NODE) {
    const current = child.nodeValue ?? ''
    if (text === current) return
    if (text.startsWith(current)) (child as Text).appendData(text.slice(current.length))
    else if (current.startsWith(text))
      (child as Text).deleteData(text.length, current.length - text.length)
    else child.nodeValue = text
  } else node.textContent = text
}

function AnimatedText({ text, onProgress }: { text: string; onProgress?: () => void }) {
  const [initial] = useState(text)
  const prefix = useRef<HTMLSpanElement>(null)
  const incoming = useRef<HTMLSpanElement>(null)
  const painter = useRef<ReturnType<typeof createReplyPainter>>(undefined)
  const progress = useRef(onProgress)
  useLayoutEffect(() => {
    progress.current = onProgress
  }, [onProgress])
  useLayoutEffect(() => {
    const settled = prefix.current
    const tail = incoming.current
    if (!settled || !tail) return
    let base = initial
    const current = createReplyPainter(initial, (value, pending, from) => {
      if (pending) {
        if (from < base.length) {
          base = value.slice(0, from)
          writeText(settled, base)
        }
        tail.dataset.painting = ''
        writeText(tail, value.slice(base.length))
      } else {
        base = value
        writeText(settled, value)
        writeText(tail, '')
        delete tail.dataset.painting
      }
      progress.current?.()
    })
    painter.current = current
    return () => current.dispose()
  }, [initial])
  useLayoutEffect(() => {
    painter.current?.push(text)
  }, [text])
  // JSX stays fixed; animation frames append to the two owned text nodes.
  return (
    <>
      <span ref={prefix}>{initial}</span>
      <span ref={incoming} className={styles.incoming} />
    </>
  )
}
