import { memo } from 'react'
import styles from './JioReply.module.css'

/** Final reply only: plain text, no streaming, Markdown or animation. */
export const JioReply = memo(function JioReply({
  text,
  interrupted = false,
}: {
  text: string
  taskId?: string
  entryId?: string
  streaming?: boolean
  active?: boolean
  interrupted?: boolean
  onProgress?: () => void
}) {
  return (
    <div className={styles.reply} data-interrupted={interrupted || undefined}>
      {text}
    </div>
  )
})
