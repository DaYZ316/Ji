import { type FormEvent, memo, useCallback, useRef, useState } from 'react'
import { useJio } from '@/shared/jio/context'
import { type ComposerImage, JioComposer } from './JioComposer'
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
  onSend: (message: string, images?: readonly string[]) => Promise<boolean>
  onStop: () => Promise<void>
  onSent: () => void
}) {
  const jio = useJio()
  const [message, setMessage] = useState(() => jio.getDraft(task.id))
  const [images, setImages] = useState<ComposerImage[]>([])
  const [submitting, setSubmitting] = useState(false)
  const sending = useRef(false)
  const hasContent = !!message.trim() || images.length > 0

  const addImages = useCallback((added: readonly ComposerImage[]) => {
    setImages((current) => [...current, ...added].slice(0, 4))
  }, [])

  const removeImage = useCallback((imageId: string) => {
    setImages((current) => current.filter((item) => item.id !== imageId))
  }, [])

  const clearImages = useCallback(() => {
    setImages([])
  }, [])

  async function send(event: FormEvent) {
    event.preventDefault()
    if (sending.current || task.processing || busy || !hasContent) return
    sending.current = true
    setSubmitting(true)
    try {
      const dataUrls = images.map((item) => item.dataUrl)
      if (await onSend(message.trim(), dataUrls)) {
        setMessage('')
        setImages([])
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
      canSend={!busy && !task.processing && hasContent}
      images={images}
      onChange={(value) => {
        setMessage(value)
        jio.saveDraft(task.id, value)
      }}
      onAddImages={addImages}
      onRemoveImage={removeImage}
      onClearImages={clearImages}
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
