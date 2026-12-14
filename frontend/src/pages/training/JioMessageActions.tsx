import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioCopyButton } from '@/shared/jio/JioCopyButton'
import { type Entry, type Feedback, updateReplyFeedback } from './jioApi'
import styles from '@/shared/jio/JioReply.module.css'

export function JioMessageActions({
  taskId,
  entry,
  text,
}: {
  taskId: string
  entry: Entry
  text: string
}) {
  const { t, i18n } = useTranslation('jio')
  const toast = useToast()
  const initial = entry.feedback ?? 'NONE'
  const [saved, setSaved] = useState({ source: initial, value: initial })
  const [pending, setPending] = useState(false)
  const saving = useRef(false)
  const mounted = useRef(false)
  if (saved.source !== initial) setSaved({ source: initial, value: initial })
  const selected = saved.source === initial ? saved.value : initial
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function rate(value: Feedback) {
    if (saving.current) return
    saving.current = true
    setPending(true)
    try {
      const result = await updateReplyFeedback(
        taskId,
        entry.id,
        selected === value ? 'NONE' : value,
      )
      if (mounted.current) setSaved({ source: initial, value: result.feedback })
    } catch (failure) {
      if (mounted.current)
        toast.showError({ id: 'jio-feedback-' + entry.id, error: describeError(failure) })
    } finally {
      saving.current = false
      if (mounted.current) setPending(false)
    }
  }

  return (
    <div className={styles.messageActions}>
      <time
        className={styles.messageTime}
        dateTime={entry.createdAt}
        title={new Date(entry.createdAt).toLocaleString(i18n.resolvedLanguage)}
      >
        {new Date(entry.createdAt).toLocaleTimeString(i18n.resolvedLanguage, {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })}
      </time>
      <div className={styles.actionButtons} data-pending={pending || undefined}>
        <JioCopyButton text={text} />
        {(['LIKE', 'DISLIKE'] as const).map((value) => {
          const label =
            value === 'LIKE'
              ? selected === value
                ? t(($) => $.unlikeReply)
                : t(($) => $.likeReply)
              : selected === value
                ? t(($) => $.undoDislikeReply)
                : t(($) => $.dislikeReply)
          return (
            <Tooltip key={value} content={label}>
              <Button
                className={styles.messageAction}
                variant={selected === value ? 'accent' : 'ghost'}
                size="sm"
                shape="circle"
                motion="rise"
                aria-label={label}
                aria-pressed={selected === value}
                disabled={pending}
                onClick={() => {
                  void rate(value)
                }}
              >
                <JioActionIcon name={value === 'LIKE' ? 'like' : 'dislike'} />
              </Button>
            </Tooltip>
          )
        })}
      </div>
    </div>
  )
}
