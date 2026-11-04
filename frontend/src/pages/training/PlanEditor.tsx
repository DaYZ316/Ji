import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, requestJson } from '@/shared/api/client'
import { FloatingField } from '@/shared/ui/FloatingField'
import { NumberField } from '@/shared/ui/NumberField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import { useToast } from '@/shared/ui/toast/toastContext'
import { usePageExitWarning } from './usePageExitWarning'
import type { ExerciseChoice } from '@/shared/exercises/catalog'
import { useTrainingMutation } from './useTrainingResource'
import { planBody, planPath, defaultTarget, write, type Plan, type PlanItem } from './api'
import { ValuesFields } from './ValuesFields'
import styles from './Training.module.css'

type PlanningEditor = {
  onChange: (draft: Plan) => void
  onSave: () => void
  disabled: boolean
  canSave: boolean
}

export function PlanEditor({ initial, planning }: { initial: Plan; planning?: PlanningEditor }) {
  const { t } = useTranslation('training')
  const toast = useToast()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [baseline, setBaseline] = useState(JSON.stringify(initial))
  const [pending, setPending] = useState<ReturnType<typeof planBody>>()
  const [conflict, setConflict] = useState(false)
  const { busy: saving, run } = useTrainingMutation()
  const busy = saving || !!planning?.disabled
  const form = useRef<HTMLFormElement>(null)
  const dirty = JSON.stringify(draft) !== baseline
  const onDraftChange = planning?.onChange
  useEffect(() => {
    onDraftChange?.(draft)
  }, [draft, onDraftChange])
  usePageExitWarning(
    !planning && (dirty || !!pending),
    t(($) => $.leavePlan),
  )
  function save(event: FormEvent) {
    event.preventDefault()
    if (!form.current?.reportValidity()) return
    if (planning) {
      planning.onSave()
      return
    }
    const body = pending ?? planBody(draft)
    setPending(body)
    void run(
      async (signal) => {
        try {
          return await write<Plan>(
            planPath(draft.id || undefined),
            draft.id ? 'PUT' : 'POST',
            body,
            signal,
          )
        } catch (error: unknown) {
          if (error instanceof ApiError && error.status === 409 && draft.id) {
            const latest = await requestJson<Plan>(planPath(draft.id), { signal })
            if (!signal.aborted) {
              setDraft((old) => ({ ...old, version: latest.version }))
              setPending(undefined)
              setConflict(true)
            }
          }
          throw error
        }
      },
      (saved) => {
        toast.show({ tone: 'success', title: t(($) => $.saved) })
        setPending(undefined)
        setConflict(false)
        setBaseline(JSON.stringify(saved))
        setDraft(saved)
        if (!initial.id) void navigate('/training/plans/' + saved.id, { replace: true })
      },
      (error) => {
        if (error instanceof ApiError && error.status < 500) setPending(undefined)
      },
    )
  }
  function add(choice: ExerciseChoice) {
    if (draft.exercises.length >= 50) return
    const item: PlanItem = {
      id: crypto.randomUUID(),
      exerciseId: choice.id,
      name: choice.name,
      recordType: choice.recordType,
      restSeconds: 90,
      notes: '',
      sets: Array.from({ length: 3 }, defaultTarget),
      snapshot: choice,
    }
    setDraft((old) => ({ ...old, exercises: [...old.exercises, item] }))
  }
  function update(index: number, change: Partial<PlanItem>) {
    setDraft((old) => ({
      ...old,
      exercises: old.exercises.map((item, i) => (i === index ? { ...item, ...change } : item)),
    }))
  }
  function move(index: number, direction: -1 | 1) {
    setDraft((old) => {
      const exercises = [...old.exercises]
      ;[exercises[index], exercises[index + direction]] = [
        exercises[index + direction],
        exercises[index],
      ]
      return { ...old, exercises }
    })
  }
  return (
    <>
      <header className={styles.heading}>
        <div>
          {planning ? (
            <h2>{t(($) => $.ai.draft)}</h2>
          ) : (
            <h1>{initial.id ? t(($) => $.editPlan) : t(($) => $.newPlan)}</h1>
          )}
          <p>{t(($) => $.exerciseCount, { count: draft.exercises.length })}</p>
        </div>
      </header>
      {conflict && (
        <p className={styles.notice} role="status">
          {t(($) => $.conflict)}
        </p>
      )}
      {pending && !busy && (
        <p className={styles.notice} role="status">
          {t(($) => $.unsaved)}
        </p>
      )}
      <form ref={form} onSubmit={save}>
        <fieldset className={styles.formFields} disabled={busy || !!pending}>
          <div className={styles.identityFields}>
            <FloatingField label={t(($) => $.name)}>
              <input
                required
                maxLength={100}
                value={draft.name}
                onChange={(event) => setDraft((old) => ({ ...old, name: event.target.value }))}
              />
            </FloatingField>
            <FloatingField label={t(($) => $.notes)}>
              <textarea
                maxLength={2000}
                value={draft.notes}
                onChange={(event) => setDraft((old) => ({ ...old, notes: event.target.value }))}
              />
            </FloatingField>
          </div>
          {draft.exercises.length === 0 && (
            <p className={styles.empty}>{t(($) => $.emptyExercises)}</p>
          )}
          <ol className={styles.exerciseList}>
            {draft.exercises.map((item, index) => (
              <li key={item.id} className={styles.exerciseBlock}>
                <header className={styles.itemHeading}>
                  <div>
                    <h2>{item.name}</h2>
                    {planning && (
                      <p>
                        {item.snapshot.origin === 'SYSTEM'
                          ? t(($) => $.sourceOfficial)
                          : t(($) => $.sourceMine)}
                      </p>
                    )}
                    {item.snapshot.provenance && (
                      <Link to={'/exercises/' + item.exerciseId + '/source'}>
                        {t(($) => $.copiedFrom, { name: item.snapshot.provenance.copiedFromName })}
                      </Link>
                    )}
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.smallButton}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      {t(($) => $.moveUp)}
                    </button>
                    <button
                      type="button"
                      className={styles.smallButton}
                      disabled={index === draft.exercises.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      {t(($) => $.moveDown)}
                    </button>
                    <button
                      type="button"
                      className={styles.smallButton}
                      onClick={() =>
                        setDraft((old) => ({
                          ...old,
                          exercises: old.exercises.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      {t(($) => $.remove)}
                    </button>
                  </div>
                </header>
                <div className={styles.identityFields}>
                  <NumberField
                    label={t(($) => $.rest)}
                    unit={t(($) => $.seconds)}
                    value={item.restSeconds}
                    min={0}
                    max={3600}
                    required
                    onValueChange={(value) =>
                      update(index, { restSeconds: value === '' ? 0 : Number(value) })
                    }
                  />
                  <FloatingField label={t(($) => $.notes)}>
                    <input
                      maxLength={1000}
                      value={item.notes}
                      onChange={(event) => update(index, { notes: event.target.value })}
                    />
                  </FloatingField>
                </div>
                <ol className={styles.setList}>
                  {item.sets.map((set, setIndex) => (
                    <li key={setIndex} className={styles.targetRow}>
                      <span className={styles.setNumber}>
                        {t(($) => $.set, { number: setIndex + 1 })}
                      </span>
                      <ValuesFields
                        type={item.recordType}
                        value={set.values}
                        onChange={(values) =>
                          update(index, {
                            sets: item.sets.map((value, i) =>
                              i === setIndex ? { ...value, values } : value,
                            ),
                          })
                        }
                      />
                      <NumberField
                        label={t(($) => $.overrideRest)}
                        unit={t(($) => $.seconds)}
                        value={set.restSeconds ?? ''}
                        placeholder={String(item.restSeconds)}
                        min={0}
                        max={3600}
                        onValueChange={(value) =>
                          update(index, {
                            sets: item.sets.map((target, i) =>
                              i === setIndex
                                ? { ...target, restSeconds: value === '' ? null : Number(value) }
                                : target,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className={styles.smallButton}
                        disabled={item.sets.length <= 1}
                        onClick={() =>
                          update(index, { sets: item.sets.filter((_, i) => i !== setIndex) })
                        }
                      >
                        {t(($) => $.remove)}
                      </button>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  className={styles.smallButton}
                  disabled={item.sets.length >= 30}
                  onClick={() => update(index, { sets: [...item.sets, defaultTarget()] })}
                >
                  {t(($) => $.addSet)}
                </button>
              </li>
            ))}
          </ol>
        </fieldset>
        <div className={styles.saveBar}>
          <LoadingButton
            type="submit"
            busy={busy}
            busyLabel={t(($) => $.saving)}
            disabled={planning ? !planning.canSave : false}
          >
            {pending ? t(($) => $.retrySave) : t(($) => $.save)}
          </LoadingButton>
        </div>
      </form>
      <details className={styles.addPanel}>
        <summary>{t(($) => $.addExercise)}</summary>
        <ExercisePicker
          onSelect={add}
          disabled={busy || !!pending || draft.exercises.length >= 50}
        />
      </details>
    </>
  )
}
