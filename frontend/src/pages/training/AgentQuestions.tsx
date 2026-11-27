import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
} from 'react'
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
  const [pageDir, setPageDir] = useState<'next' | 'prev'>()
  const focusQuestion = useRef(false)
  const focusCustom = useRef<string | undefined>(undefined)
  const sending = useRef(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const previousHeight = useRef<number | null>(null)
  const heightAnimation = useRef<Animation | null>(null)
  const legendRefs = useRef<Map<string, HTMLLegendElement>>(new Map())
  const answers = questions.map((q) =>
    choices[q.id] === -1 ? custom[q.id]?.trim() : q.options[choices[q.id]],
  )
  const message = questions.map((q, i) => q.text + '\n' + (answers[i] ?? '')).join('\n\n')
  const complete = answers.every((answer) => !!answer) && message.length <= 4000
  const currentPage = Math.min(page, Math.max(0, questions.length - 1))
  const activeQuestionId = questions[currentPage]?.id

  useLayoutEffect(() => {
    const from = previousHeight.current
    previousHeight.current = null
    if (heightAnimation.current) {
      heightAnimation.current.onfinish = null
      heightAnimation.current.oncancel = null
      heightAnimation.current.cancel()
      heightAnimation.current = null
    }
    const node = stageRef.current
    if (
      !node ||
      from === null ||
      typeof node.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    const to = node.getBoundingClientRect().height
    if (Math.abs(from - to) <= 0.5) return
    const computed = getComputedStyle(node)
    const time = computed.getPropertyValue('--motion-move').trim()
    const parsed = Number.parseFloat(time)
    const duration = Number.isFinite(parsed) ? parsed * (time.endsWith('ms') ? 1 : 1000) : 300
    const easing = computed.getPropertyValue('--ease-out').trim() || 'ease-out'
    const animation = node.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration,
      easing,
    })
    heightAnimation.current = animation
    const cleanup = () => {
      if (heightAnimation.current === animation) heightAnimation.current = null
    }
    animation.onfinish = cleanup
    animation.oncancel = cleanup
  }, [currentPage])

  useEffect(
    () => () => {
      if (heightAnimation.current) {
        heightAnimation.current.onfinish = null
        heightAnimation.current.oncancel = null
        heightAnimation.current.cancel()
        heightAnimation.current = null
      }
    },
    [],
  )

  useEffect(() => {
    if (!focusQuestion.current || !activeQuestionId) return
    focusQuestion.current = false
    legendRefs.current.get(activeQuestionId)?.focus({ preventScroll: true })
  }, [currentPage, activeQuestionId])

  function changePage(next: number) {
    if (next === currentPage) return
    previousHeight.current = stageRef.current?.getBoundingClientRect().height ?? null
    focusQuestion.current = true
    setPageDir(next > currentPage ? 'next' : 'prev')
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
                  <span key={currentPage} className={styles.pageValue} data-dir={pageDir}>
                    {t(($) => $.questionPage, { page: currentPage + 1, total: questions.length })}
                  </span>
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
      <div ref={stageRef} className={styles.stage}>
        {questions.map((q, index) => {
          const position = index < currentPage ? 'before' : index > currentPage ? 'after' : 'active'
          const isActive = position === 'active'
          return (
            <div
              key={q.id}
              className={styles.slide}
              data-position={position}
              inert={!isActive}
              aria-hidden={!isActive || undefined}
            >
              <fieldset disabled={!current || disabled || !isActive}>
                <legend
                  tabIndex={-1}
                  ref={(node) => {
                    if (node) legendRefs.current.set(q.id, node)
                    else legendRefs.current.delete(q.id)
                  }}
                >
                  {q.text}
                </legend>
                <div className={styles.options}>
                  {q.options.map((option, optionIndex) => (
                    <button
                      key={option}
                      type="button"
                      className={styles.option}
                      aria-pressed={choices[q.id] === optionIndex}
                      onPointerDown={setChoiceOrigin}
                      onFocus={resetChoiceOrigin}
                      onClick={() => setChoices((old) => ({ ...old, [q.id]: optionIndex }))}
                    >
                      <span>{option}</span>
                      {option === q.recommendedOption && (
                        <span className={styles.recommended}>
                          {t(($) => $.questionRecommended)}
                        </span>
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
                      onChange={(event) =>
                        setCustom((old) => ({ ...old, [q.id]: event.target.value }))
                      }
                    />
                  </div>
                </div>
              </fieldset>
            </div>
          )
        })}
      </div>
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
