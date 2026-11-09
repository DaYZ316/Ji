import { memo, useRef, useState, type FormEvent } from 'react'
import { useJio } from '@/shared/jio/context'
import { AgentTrustSelect } from '@/shared/jio/AgentTrustSelect'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { JioComposer } from './JioComposer'
import { mutation, type AgentTool, type JioTask } from './jioApi'

export const JioChatComposer = memo(function JioChatComposer({
  task,
  busy,
  blocked,
  tools,
  ready,
  run,
  onSent,
}: {
  task: JioTask
  busy: boolean
  blocked: boolean
  tools: AgentTool[]
  ready: boolean
  run: (action: string, method: string, body: unknown) => Promise<JioTask | undefined>
  onSent: () => void
}) {
  const jio = useJio()
  const [message, setMessage] = useState(() => jio.getDraft(task.id))
  const sending = useRef(false)
  async function send(event: FormEvent) {
    event.preventDefault()
    if (!ready || sending.current || task.processing || busy || blocked || !message.trim()) return
    sending.current = true
    const waiting = tools.find((tool) => tool.state === 'WAITING')
    const input = {
      ...mutation(task.version),
      message: message.trim(),
      ...(waiting
        ? { pendingConfirmation: { toolCallId: waiting.id, previewVersion: waiting.revision } }
        : {}),
    }
    registerAgentOrigin(input.operationId)
    try {
      if (await run('turns', 'POST', input)) {
        setMessage('')
        jio.saveDraft(task.id, '')
        onSent()
      }
    } finally {
      sending.current = false
    }
  }
  return (
    <JioComposer
      id={'jio-message-' + task.id}
      value={message}
      disabled={busy || blocked}
      canSend={!busy && !blocked && ready && !!message.trim()}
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
              disabled: busy || blocked,
              onStop: () => {
                void run('stop', 'POST', mutation(task.version))
              },
            }
          : undefined
      }
      options={
        <AgentTrustSelect
          pill
          value={task.trustLevel ?? 'CONFIRM'}
          disabled={busy}
          onChange={(trustLevel) => {
            void run('permission', 'PUT', { ...mutation(task.version), trustLevel })
          }}
        />
      }
    />
  )
})
