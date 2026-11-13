import {type FormEvent, memo, useEffect, useRef, useState} from 'react'
import {useJio} from '@/shared/jio/context'
import {registerAgentOrigin} from '@/shared/jio/agentOrigins'
import {Button} from '@/shared/ui/Button'
import {Tooltip} from '@/shared/ui/tooltip/Tooltip'
import {JioActionIcon} from '@/shared/jio/JioActionIcon'
import {useTranslation} from 'react-i18next'
import {AgentQuestions} from './AgentQuestions'
import {JioComposer} from './JioComposer'
import {JioTrustMenu} from './JioTrustMenu'
import {type AgentTool, type JioTask, mutation, readAgentQuestions} from './jioApi'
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
  const {t} = useTranslation('jio')
  const [message, setMessage] = useState(() => jio.getDraft(task.id))
  const [dismissedQuestion, setDismissedQuestion] = useState<string>()
  const sending = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  const questionKey = task.lastTurnOperationId + ':' + task.questions.map((q) => q.id).join(',')
  const asking = !task.processing && task.displayState === 'WAITING' && task.questions.length > 0
  const questionTool = tools.find(
    (tool) =>
      tool.name === 'ask_user' &&
      tool.state === 'SUCCEEDED' &&
      tool.operationId === task.lastTurnOperationId,
  )
  const questions = readAgentQuestions(questionTool?.arguments) ?? task.questions
  const questionOpen = asking && dismissedQuestion !== questionKey
  const questionPanelId = 'jio-questions-' + task.id
  useEffect(() => {
    if (!restoreFocus.current) return
    restoreFocus.current = false
    root.current
      ?.querySelector<HTMLElement>(
        questionOpen ? '[data-question-close]' : '[data-question-input] textarea',
      )
      ?.focus()
  }, [questionOpen])

  function toggleQuestions(open: boolean) {
    restoreFocus.current = true
    setDismissedQuestion(open ? undefined : questionKey)
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!ready || sending.current || task.processing || busy || blocked || !message.trim()) return
    sending.current = true
    const waiting = tools.find((tool) => tool.state === 'WAITING')
    const input = {
      ...mutation(task.version),
      message: message.trim(),
      ...(waiting
        ? {pendingConfirmation: {toolCallId: waiting.id, previewVersion: waiting.revision}}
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
    <div ref={root}>
      {asking && (
        <section
          id={questionPanelId}
          className={styles.questionComposer}
          hidden={!questionOpen}
          inert={!questionOpen}
          aria-label={t(($) => $.questionWaiting)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopPropagation()
            toggleQuestions(false)
          }}
        >
          <div className={styles.questionHeader}>
            <span>{t(($) => $.questionWaiting)}</span>
            <Tooltip content={t(($) => $.questionClose)}>
              <Button
                className={styles.questionClose}
                motion="rise"
                data-question-close
                aria-label={t(($) => $.questionClose)}
                onClick={() => toggleQuestions(false)}
              >
                <JioActionIcon name="close"/>
              </Button>
            </Tooltip>
          </div>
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
        </section>
      )}
      <div data-question-input hidden={questionOpen} inert={questionOpen}>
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
            <JioTrustMenu
              value={task.trustLevel ?? 'CONFIRM'}
              disabled={busy}
              onChange={(trustLevel) => {
                void run('permission', 'PUT', {...mutation(task.version), trustLevel})
              }}
            />
          }
          actions={
            asking && (
              <Tooltip content={t(($) => $.questionAnswer)}>
                <Button
                  className={styles.questionSwitch}
                  motion="rise"
                  aria-label={t(($) => $.questionAnswer)}
                  aria-expanded={questionOpen}
                  aria-controls={questionPanelId}
                  onClick={() => toggleQuestions(true)}
                >
                  <JioActionIcon name="question"/>
                </Button>
              </Tooltip>
            )
          }
        />
      </div>
    </div>
  )
})
