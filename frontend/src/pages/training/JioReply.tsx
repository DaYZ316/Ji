import {memo} from 'react'
import {JioMarkdown} from './JioMarkdown'
import {JioCopyButton} from './JioCopyButton'
import styles from './JioReply.module.css'

/** Historical/final replies share the live renderer without replaying its animation. */
export const JioReply = memo(function JioReply({
                                                 text,
                                                 interrupted = false,
                                               }: {
  text: string
  interrupted?: boolean
}) {
  return (
    <div className={styles.reply} data-interrupted={interrupted || undefined}>
      <JioMarkdown text={text}/>
      {text && (
        <div className={styles.messageActions}>
          <JioCopyButton text={text}/>
        </div>
      )}
    </div>
  )
})
