import { memo, useRef, useState, type FormEvent } from 'react'
import { useJio } from '@/shared/jio/context'
import { AgentTrustSelect } from '@/shared/jio/AgentTrustSelect'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { Button } from '@/shared/ui/Button'
import { useTranslation } from 'react-i18next'
import { AgentQuestions } from './AgentQuestions'
import { JioComposer } from './JioComposer'
import { mutation, readAgentQuestions, type AgentTool, type JioTask } from './jioApi'
import styles from './JioComposer.module.css'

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
  const { t } = useTranslation('jio')
  const [message, setMessage] = useState(() => jio.getDraft(task.id))
  const [dismissedQuestion, setDismissedQuestion] = useState<string>()
  const sending = useRef(false)
  const questionKey = task.lastTurnOperationId + ':' + task.questions.map((q) => q.id).join(',')
  const asking = !task.processing && task.displayState === 'WAITING' && task.questions.length > 0
  const questionTool = tools.find(
    (tool) =>
      tool.name === 'ask_user' &&
      tool.state === 'SUCCEEDED' &&
      tool.operationId === task.lastTurnOperationId,
  )
  const questions = readAgentQuestions(questionTool?.arguments) ?? task.questions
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
  if (asking && dismissedQuestion !== questionKey)
    return (
      <section className={styles.questionComposer} aria-label={t(($) => $.questionWaiting)}>
        <AgentQuestions
          key={questionKey}
          questions={questions}
          task={task}
          current
          disabled={busy || blocked || !ready}
          run={run}
          onAnswered={onSent}
          inComposer
        />
        <Button
          className={styles.questionSwitch}
          motion="rise"
          onClick={() => setDismissedQuestion(questionKey)}
        >
          {t(($) => $.questionTypeAnswer)}
        </Button>
      </section>
    )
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
