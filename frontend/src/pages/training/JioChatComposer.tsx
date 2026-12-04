import { type FormEvent, memo, useRef, useState } from 'react'
import { useJio } from '@/shared/jio/context'
import { JioComposer } from './JioComposer'
import { type JioTask } from './jioApi'

export const JioChatComposer = memo(function JioChatComposer({
  task,
  busy,
  onSend,
  onStop,
  onSent,
}: {
  task: JioTask
  busy: boolean
  onSend: (message: string) => Promise<boolean>
  onStop: () => Promise<void>
  onSent: () => void
}) {
  const jio = useJio()
  const [message, setMessage] = useState(() => jio.getDraft(task.id))
  const [submitting, setSubmitting] = useState(false)
  const sending = useRef(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    if (sending.current || task.processing || busy || !message.trim()) return
    sending.current = true
    setSubmitting(true)
    try {
      if (await onSend(message.trim())) {
        setMessage('')
        jio.saveDraft(task.id, '')
        onSent()
      }
    } finally {
      sending.current = false
      setSubmitting(false)
    }
  }

  return (
    <JioComposer
      id={'jio-message-' + task.id}
      value={message}
      disabled={busy}
      busy={submitting}
      canSend={!busy && !task.processing && !!message.trim()}
      onChange={(value) => {
        setMessage(value)
        jio.saveDraft(task.id, value)
      }}
      onSubmit={(event) => {
        void send(event)
      }}
      stopping={
        task.processing
          ? {
              disabled: busy,
              onStop: () => {
                void onStop()
              },
            }
          : undefined
      }
    />
  )
})
