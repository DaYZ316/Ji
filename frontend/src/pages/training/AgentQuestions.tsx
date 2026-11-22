import { useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import { registerAgentOrigin } from '@/shared/jio/agentOrigins'
import { type AgentQuestion, type JioTask, mutation } from './jioApi'
import styles from './AgentQuestions.module.css'

export function AgentQuestions({
  questions,
  task,
  current,
  disabled,
  run,
  onAnswered,
  inComposer = false,
  onClose,
}: {
  questions: AgentQuestion[]
  task: JioTask
  current: boolean
  disabled: boolean
  run: (action: string, method: string, body: unknown) => Promise<JioTask | undefined>
  onAnswered?: () => void
  inComposer?: boolean
  onClose?: () => void
}) {
  const { t } = useTranslation('jio')
  const [choices, setChoices] = useState<Record<string, number>>({})
  const [custom, setCustom] = useState<Record<string, string>>({})
  const [page, setPage] = useState(0)
  const focusQuestion = useRef(false)
  const focusCustom = useRef<string | undefined>(undefined)
  const sending = useRef(false)
  const answers = questions.map((q) =>
    choices[q.id] === -1 ? custom[q.id]?.trim() : q.options[choices[q.id]],
  )
  const message = questions.map((q, i) => q.text + '\n' + (answers[i] ?? '')).join('\n\n')
  const complete = answers.every((answer) => !!answer) && message.length <= 4000
  const currentPage = Math.min(page, Math.max(0, questions.length - 1))

  function changePage(next: number) {
    focusQuestion.current = true
    setPage(next)
  }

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
      {(inComposer || questions.length > 1) && (
        <div className={styles.header}>
          {inComposer && <span>{t(($) => $.questionWaiting)}</span>}
          <div className={styles.headerActions}>
            {questions.length > 1 && (
              <>
                <Tooltip content={t(($) => $.questionPrevious)}>
                  <Button
                    className={styles.iconButton}
                    variant="ghost"
                    width="compact"
                    motion="fade"
                    aria-label={t(($) => $.questionPrevious)}
                    disabled={disabled || currentPage === 0}
                    onClick={() => changePage(currentPage - 1)}
                  >
                    <JioActionIcon name="chevronLeft" />
                  </Button>
                </Tooltip>
                <span className={styles.page} aria-live="polite" aria-atomic="true">
                  {t(($) => $.questionPage, { page: currentPage + 1, total: questions.length })}
                </span>
                <Tooltip content={t(($) => $.questionNext)}>
                  <Button
                    className={`${styles.iconButton} ${styles.nextButton}`}
                    variant="ghost"
                    width="compact"
                    motion="fade"
                    aria-label={t(($) => $.questionNext)}
                    disabled={disabled || currentPage === questions.length - 1}
                    onClick={() => changePage(currentPage + 1)}
                  >
                    <JioActionIcon name="chevronLeft" />
                  </Button>
                </Tooltip>
              </>
            )}
            {onClose && (
              <Tooltip content={t(($) => $.questionClose)}>
                <Button
                  className={styles.iconButton}
                  variant="ghost"
                  width="compact"
                  motion="fade"
                  data-question-close
                  aria-label={t(($) => $.questionClose)}
                  onClick={onClose}
                >
                  <JioActionIcon name="close" />
                </Button>
              </Tooltip>
            )}
          </div>
        </div>
      )}
      {questions.slice(currentPage, currentPage + 1).map((q) => (
        <fieldset key={q.id} disabled={!current || disabled}>
          <legend
            tabIndex={-1}
            ref={(node) => {
              if (node && focusQuestion.current) {
                node.focus()
                focusQuestion.current = false
              }
            }}
          >
            {q.text}
          </legend>
          <div className={styles.options}>
            {q.options.map((option, index) => (
              <button
                key={option}
                type="button"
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
              </button>
            ))}
            <div className={styles.otherChoice} data-selected={choices[q.id] === -1}>
              <button
                type="button"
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
              </button>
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
          <Button
            className={styles.submit}
            type="submit"
            disabled={disabled || !complete}
            aria-label={t(($) => $.questionSubmit)}
          >
            {t(($) => $.send)}
          </Button>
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
