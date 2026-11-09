import { useContext, useState } from 'react'
import { ReplyWriting } from './replyTextPlugin'
import styles from './JioReply.module.css'

const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })

export function JioReplyText({ text }: { text: string }) {
  const writing = useContext(ReplyWriting)
  const [initial] = useState(text.length)
  if (!writing) return text

  // Only the tail needs animated DOM. Stable offsets keep existing letters from replaying.
  const tail = Array.from(segmenter.segment(text)).slice(-64)
  const start = tail[0]?.index ?? text.length
  return (
    <>
      <span key="prefix">{text.slice(0, start)}</span>
      {tail.map((part) => (
        <span key={part.index} className={part.index >= initial ? styles.glyph : undefined}>
          {part.segment}
        </span>
      ))}
    </>
  )
}
