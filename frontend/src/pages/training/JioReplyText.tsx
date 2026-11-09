import { memo, useContext, useEffect, useState } from 'react'
import { ReplyWriting } from './replyTextPlugin'
import { expireTextRun, initialTextRun, replyFadeDuration, updateTextRun } from './replyTextRuns'
import styles from './JioReply.module.css'

export const JioReplyText = memo(function JioReplyText({ text }: { text: string }) {
  const writing = useContext(ReplyWriting)
  const [run, setRun] = useState(() => initialTextRun(text, writing))
  let current = run
  if (run.text !== text || run.writing !== writing) {
    current = updateTextRun(run, text, writing, performance.now())
    setRun(current)
  }
  useEffect(() => {
    const first = current.chunks[0]
    if (!first) return
    const timer = setTimeout(
      () => setRun((old) => expireTextRun(old, performance.now())),
      Math.max(1, first.at + replyFadeDuration - performance.now()),
    )
    return () => clearTimeout(timer)
  }, [current.chunks])
  if (!current.chunks.length) return text
  return (
    <>
      <span key="prefix">{text.slice(0, current.chunks[0].start)}</span>
      {current.chunks.map((chunk) => (
        <span key={chunk.start} className={styles.glyph}>
          {text.slice(chunk.start, chunk.end)}
        </span>
      ))}
    </>
  )
})
