import { useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { mutation, type AgentQuestion, type JioTask } from './jioApi'
import styles from './AgentQuestions.module.css'

export function AgentQuestions({
  questions,
  task,
  current,
  disabled,
  run,
  onAnswered,
  inComposer = false,
}: {
  questions: AgentQuestion[]
  task: JioTask
  current: boolean
  disabled: boolean
  run: (action: string, method: string, body: unknown) => Promise<JioTask | undefined>
  onAnswered?: () => void
  inComposer?: boolean
}) {
  const { t } = useTranslation('jio')
  const [choices, setChoices] = useState<Record<string, number>>({})
  const [custom, setCustom] = useState<Record<string, string>>({})
  const focusCustom = useRef<string | undefined>(undefined)
  const sending = useRef(false)
  const answers = questions.map((q) =>
    choices[q.id] === -1 ? custom[q.id]?.trim() : q.options[choices[q.id]],
  )
  const message = questions.map((q, i) => q.text + '\n' + (answers[i] ?? '')).join('\n\n')
  const complete = answers.every((answer) => !!answer) && message.length <= 4000
  return (
    <form
      className={styles.questions}
      onSubmit={(event) => {
        event.preventDefault()
        if (!current || disabled || !complete || sending.current) return
        sending.current = true
        const input = { ...mutation(task.version), message }
        registerAgentOrigin(input.operationId)
        void run('turns', 'POST', input)
          .then((next) => {
            if (next) onAnswered?.()
          })
          .finally(() => {
            sending.current = false
          })
      }}
    >
      {questions.map((q) => (
        <fieldset key={q.id} disabled={!current || disabled}>
          <legend>{q.text}</legend>
          <div className={styles.options}>
            {q.options.map((option, index) => (
              <Button
                key={option}
                className={styles.option}
                aria-pressed={choices[q.id] === index}
                onPointerDown={setChoiceOrigin}
                onFocus={resetChoiceOrigin}
                onClick={() => setChoices((old) => ({ ...old, [q.id]: index }))}
              >
                <span>{option}</span>
                {option === q.recommendedOption && (
                  <span className={styles.recommended}>{t(($) => $.questionRecommended)}</span>
                )}
              </Button>
            ))}
            <div className={styles.otherChoice} data-selected={choices[q.id] === -1}>
              <Button
                className={`${styles.option} ${styles.otherButton}`}
                aria-pressed={choices[q.id] === -1}
                onPointerDown={setChoiceOrigin}
                onFocus={resetChoiceOrigin}
                onClick={() => {
                  focusCustom.current = q.id
                  setChoices((old) => ({ ...old, [q.id]: -1 }))
                }}
              >
                {t(($) => $.questionOther)}
              </Button>
              <input
                ref={(node) => {
                  if (node && !node.disabled && focusCustom.current === q.id) {
                    node.focus()
                    focusCustom.current = undefined
                  }
                }}
                className={styles.otherInput}
                type="text"
                disabled={choices[q.id] !== -1}
                aria-hidden={choices[q.id] !== -1}
                aria-label={t(($) => $.questionCustom)}
                placeholder={t(($) => $.questionCustom)}
                maxLength={2000}
                value={custom[q.id] ?? ''}
                onChange={(event) => setCustom((old) => ({ ...old, [q.id]: event.target.value }))}
              />
            </div>
          </div>
        </fieldset>
      ))}
      {current && (
        <>
          <p className={styles.hint}>
            {t(($) =>
              message.length > 4000
                ? $.questionTooLong
                : inComposer
                  ? $.questionComposerHint
                  : $.questionHint,
            )}
          </p>
          <Tooltip content={t(($) => $.questionSubmit)}>
            <Button
              className={styles.submit}
              type="submit"
              disabled={disabled || !complete}
              aria-label={t(($) => $.questionSubmit)}
            >
              <JioActionIcon name="send" />
            </Button>
          </Tooltip>
        </>
      )}
    </form>
  )
}

function setChoiceOrigin(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const rect = button.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  button.style.setProperty(
    '--question-click-x',
    `${((event.clientX - rect.left) / rect.width) * 100}%`,
  )
  button.style.setProperty(
    '--question-click-y',
    `${((event.clientY - rect.top) / rect.height) * 100}%`,
  )
}

function resetChoiceOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--question-click-x', '50%')
  event.currentTarget.style.setProperty('--question-click-y', '50%')
}
