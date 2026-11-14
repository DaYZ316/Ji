import { memo } from 'react'
import { JioMarkdown } from './JioMarkdown'
import { JioMessageActions } from './JioMessageActions'
import type { Entry } from './jioApi'
import styles from './JioReply.module.css'

/** Historical/final replies share the live renderer without replaying its animation. */
export const JioReply = memo(function JioReply({
  text,
  taskId,
  entry,
  interrupted = false,
}: {
  text: string
  taskId: string
  entry: Entry
  interrupted?: boolean
}) {
  return (
    <div className={styles.reply} data-interrupted={interrupted || undefined}>
      <JioMarkdown text={text} />
      {text && <JioMessageActions key={entry.id} taskId={taskId} entry={entry} text={text} />}
    </div>
  )
})
