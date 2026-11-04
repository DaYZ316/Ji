import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingState } from '@/shared/ui/LoadingState'
import { FloatingField } from '@/shared/ui/FloatingField'
import { useToast } from '@/shared/ui/toast/toastContext'
import { PlanEditor } from './PlanEditor'
import { PlanningRequirementsForm } from './PlanningRequirementsForm'
import { planningModel } from './planningApi'
import { usePlanningSession } from './usePlanningSession'
import { usePageExitWarning } from './usePageExitWarning'
import styles from './AiPlanBuilder.module.css'

export function AiPlanBuilder({ active }: { active: boolean }) {
  const { t } = useTranslation('training')
  const planning = usePlanningSession(active)
  const { session, settings, busy, dirty, valid, conflict, uncertain } = planning
  const model = planningModel(settings)
  const [message, setMessage] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [requirementsDirty, setRequirementsDirty] = useState(false)
  const [requirementsStarted, setRequirementsStarted] = useState(false)
  const [requirementsSent, setRequirementsSent] = useState(false)
  const [requirementsRevision, setRequirementsRevision] = useState(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const lengthHint = useId()
  const navigate = useNavigate()
  const toast = useToast()
  const processing = !!session?.processing || !!busy
  usePageExitWarning(
    dirty || requirementsDirty || !!message.trim() || Object.keys(answers).length > 0,
    t(($) => $.ai.leave),
  )
  const questionKey =
    session?.questions.map((question) => question.id + question.text).join('|') ?? ''
  useEffect(() => {
    if (active && questionKey) input.current?.focus({ preventScroll: true })
  }, [active, questionKey])
  const navigateSaved = (id: string) => {
    toast.show({ tone: 'success', title: t(($) => $.saved) })
    void navigate('/training/plans/' + id, { replace: true })
  }
  const selected =
    session?.questions
      .filter((question) => answers[question.id])
      .map((question) => question.text + '\n' + answers[question.id])
      .join('\n\n') ?? ''
  const text = [selected, message.trim()].filter(Boolean).join('\n\n')
  const latestTurn = session?.turns.at(-1)?.id
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text || text.length > 4000) return
    void planning.send(text).then((sent) => {
      if (sent) {
        setMessage('')
        setAnswers({})
      }
    })
  }
  function save() {
    void planning.save().then((plan) => {
      if (plan) navigateSaved(plan.id)
    })
  }
  async function submitRequirements(requirements: string) {
    setRequirementsStarted(true)
    const sent = await planning.send(requirements)
    if (sent) {
      setRequirementsSent(true)
      setRequirementsDirty(false)
    }
    return sent
  }
  const canSend =
    !!model && !processing && !conflict && valid && (!session || session.status === 'ACTIVE')
  const showRequirements = !session?.turns.length || (requirementsStarted && !requirementsSent)
  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1>{t(($) => $.ai.title)}</h1>
          <p>{t(($) => $.ai.description)}</p>
        </div>
        {session && (
          <Button
            disabled={!!busy}
            onClick={() => {
              if (window.confirm(t(($) => $.ai.resetConfirm))) {
                void planning.reset().then((done) => {
                  if (done) {
                    setMessage('')
                    setAnswers({})
                    setRequirementsStarted(false)
                    setRequirementsSent(false)
                    setRequirementsDirty(false)
                    setRequirementsRevision((old) => old + 1)
                  }
                })
              }
            }}
          >
            {t(($) => $.ai.reset)}
          </Button>
        )}
      </header>
      {!planning.loaded ? (
        <LoadingState label={t(($) => $.ai.loading)} />
      ) : (
        <div className={`${styles.workspace}${session?.draft ? ' ' + styles.withDraft : ''}`}>
          <section className={styles.conversation} aria-label={t(($) => $.ai.conversation)}>
            <div className={styles.model}>
              {model ? (
                <>
                  <span>{model.name}</span>
                  <span>{model.model}</span>
                </>
              ) : (
                <span>{t(($) => $.ai.unconfigured)}</span>
              )}
              <Link to="/account#ai">{t(($) => $.ai.settings)}</Link>
            </div>
            <p className={styles.privacy}>{t(($) => $.ai.privacy)}</p>
            {!showRequirements && (
              <ol className={styles.turns}>
                {session?.turns.map((turn) => (
                  <li key={turn.id} className={styles.turn}>
                    <span className={styles.speaker}>{t(($) => $.ai.you)}</span>
                    <p>{turn.message}</p>
                    {turn.response &&
                      !(turn.id === latestTurn && turn.response.questions.length > 0) && (
                        <>
                          <span className={styles.speaker}>{t(($) => $.ai.assistant)}</span>
                          {turn.response.questions.map((question) => (
                            <p key={question.id}>{question.text}</p>
                          ))}
                          {turn.response.draft && <p>{t(($) => $.ai.generated)}</p>}
                          {turn.response.rationale && <p>{turn.response.rationale}</p>}
                        </>
                      )}
                    {turn.errorCode && <p>{t(($) => $.ai.turnIncomplete)}</p>}
                  </li>
                ))}
              </ol>
            )}
            {session?.status === 'SAVED' && session.savedPlanId ? (
              <Link to={'/training/plans/' + session.savedPlanId}>{t(($) => $.ai.openSaved)}</Link>
            ) : showRequirements ? (
              <PlanningRequirementsForm
                key={requirementsRevision}
                busy={busy === 'turn' || !!session?.processing}
                disabled={processing || conflict || uncertain}
                submitDisabled={!canSend}
                onSubmit={submitRequirements}
                onDirtyChange={setRequirementsDirty}
              />
            ) : (
              <form className={styles.composer} onSubmit={send}>
                {!!session?.questions.length && (
                  <div className={styles.questions}>
                    <span className={styles.speaker}>{t(($) => $.ai.assistant)}</span>
                    {session.questions.map((question) => (
                      <fieldset
                        key={question.id}
                        className={styles.question}
                        disabled={!canSend || uncertain}
                      >
                        <legend>{question.text}</legend>
                        <div className={styles.choices}>
                          {question.options.map((option) => (
                            <Button
                              key={option}
                              className={styles.choice}
                              aria-pressed={answers[question.id] === option}
                              onClick={() =>
                                setAnswers((old) => ({
                                  ...old,
                                  [question.id]: old[question.id] === option ? '' : option,
                                }))
                              }
                            >
                              {option}
                            </Button>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                )}
                <FloatingField
                  label={session?.turns.length ? t(($) => $.ai.reply) : t(($) => $.ai.requirement)}
                >
                  <textarea
                    ref={input}
                    maxLength={4000}
                    value={message}
                    disabled={!canSend || uncertain}
                    aria-invalid={text.length > 4000 || undefined}
                    aria-describedby={text.length > 4000 ? lengthHint : undefined}
                    placeholder={t(($) => $.ai.placeholder)}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </FloatingField>
                {text.length > 4000 && (
                  <p id={lengthHint} role="status">
                    {t(($) => $.ai.tooLong)}
                  </p>
                )}
                <div className={styles.actions}>
                  <LoadingButton
                    busy={busy === 'turn' || !!session?.processing}
                    busyLabel={t(($) => $.ai.thinking)}
                    disabled={!canSend || !text || text.length > 4000}
                  >
                    {t(($) => $.ai.send)}
                  </LoadingButton>
                  <span className={styles.sync} role="status">
                    {dirty ? t(($) => $.ai.unsynced) : session?.draft ? t(($) => $.ai.synced) : ''}
                  </span>
                </div>
                {uncertain && <p className={styles.privacy}>{t(($) => $.ai.uncertain)}</p>}
              </form>
            )}
            {conflict && (
              <section className={styles.notice} aria-label={t(($) => $.conflict)}>
                <p>{t(($) => $.ai.conflict)}</p>
                <div className={styles.actions}>
                  <Button
                    onClick={() => {
                      planning.resolveConflict(false)
                      setAnswers({})
                      setRequirementsStarted(false)
                      setRequirementsDirty(false)
                    }}
                  >
                    {t(($) => $.ai.useLatest)}
                  </Button>
                  {dirty && session?.status === 'ACTIVE' && session.canSave && (
                    <Button onClick={() => planning.resolveConflict(true)}>
                      {t(($) => $.ai.keepLocal)}
                    </Button>
                  )}
                </div>
              </section>
            )}
          </section>
          {session?.draft && (
            <section className={styles.preview} aria-label={t(($) => $.ai.draft)}>
              {session.rationale && <p className={styles.rationale}>{session.rationale}</p>}
              <PlanEditor
                key={session.id + ':' + planning.editorRevision}
                initial={{ ...session.draft, id: '', version: 0 }}
                planning={{
                  onChange: planning.changeDraft,
                  onSave: save,
                  disabled: processing || conflict || uncertain || !session.canSave,
                  canSave: session.canSave && !conflict && valid,
                }}
              />
            </section>
          )}
        </div>
      )}
    </>
  )
}
