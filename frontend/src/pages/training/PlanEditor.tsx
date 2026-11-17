import { type FormEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ApiError, requestJson } from '@/shared/api/client'
import { FloatingField } from '@/shared/ui/FloatingField'
import { NumberField } from '@/shared/ui/NumberField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import { useToast } from '@/shared/ui/toast/toastContext'
import { usePageExitWarning } from './usePageExitWarning'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import type { ExerciseChoice } from '@/shared/exercises/catalog'
import { useTrainingMutation } from './useTrainingResource'
import { defaultTarget, type Plan, planBody, type PlanItem, planPath, write } from './api'
import { RecordLabel, ValuesFields } from './ValuesFields'
import { exerciseName } from './exerciseName'
import styles from './Training.module.css'

const reorderMotion = { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
const padded = (value: number) => String(value).padStart(2, '0')

type PlanningEditor = {
  onChange: (draft: Plan) => void
  onSave: () => void
  disabled: boolean
  canSave: boolean
}

export function PlanEditor({ initial, planning }: { initial: Plan; planning?: PlanningEditor }) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const reveal = useReveal<HTMLDivElement>()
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
  const formId = useId()
  const list = useRef<HTMLOListElement>(null)
  const addPanel = useRef<HTMLDetailsElement>(null)
  const positions = useRef<{ moved: string; focused: boolean; tops: Map<string, number> }>(null)
  const [entering, setEntering] = useState<{ item?: string; set?: string }>({})
  const [addOpen, setAddOpen] = useState(initial.exercises.length === 0)
  const totalSets = draft.exercises.reduce((sum, item) => sum + item.sets.length, 0)
  const restSeconds = draft.exercises
    .flatMap((item) => item.sets.map((set) => set.restSeconds ?? item.restSeconds))
    .slice(0, -1)
    .reduce((sum, value) => sum + value, 0)
  const restInMinutes = restSeconds >= 60
  const order = draft.exercises.map((item) => item.id).join('|')
  useLayoutEffect(() => {
    const before = positions.current
    positions.current = null
    const node = list.current
    if (!before || !node) return
    const moved = node.querySelector<HTMLElement>(`[data-item-id="${before.moved}"]`)
    if (before.focused && moved && !moved.contains(document.activeElement))
      moved.querySelector<HTMLButtonElement>('[data-move]:enabled')?.focus({ preventScroll: true })
    moved?.scrollIntoView({ block: 'nearest' })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animations: Animation[] = []
    node.querySelectorAll<HTMLElement>('[data-item-id]').forEach((element) => {
      const top = before.tops.get(element.dataset.itemId ?? '')
      if (top === undefined) return
      const delta = top - element.getBoundingClientRect().top
      if (Math.abs(delta) < 1) return
      animations.push(
        element.animate(
          [{ transform: `translateY(${delta}px)` }, { transform: 'none' }],
          reorderMotion,
        ),
      )
    })
    return () => animations.forEach((animation) => animation.cancel())
  }, [order])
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
    setEntering({ item: item.id })
    setDraft((old) => ({ ...old, exercises: [...old.exercises, item] }))
  }

  function openPicker() {
    const panel = addPanel.current
    if (!panel) return
    panel.open = true
    setAddOpen(true)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    panel.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    panel.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true })
  }

  function update(index: number, change: Partial<PlanItem>) {
    setDraft((old) => ({
      ...old,
      exercises: old.exercises.map((item, i) => (i === index ? { ...item, ...change } : item)),
    }))
  }

  function move(index: number, direction: -1 | 1) {
    const node = list.current
    if (node) {
      positions.current = {
        moved: draft.exercises[index].id,
        focused: node.contains(document.activeElement),
        tops: new Map(
          Array.from(node.querySelectorAll<HTMLElement>('[data-item-id]'), (element) => [
            element.dataset.itemId ?? '',
            element.getBoundingClientRect().top,
          ]),
        ),
      }
    }
    setDraft((old) => {
      const exercises = [...old.exercises]
      ;[exercises[index], exercises[index + direction]] = [
        exercises[index + direction],
        exercises[index],
      ]
      return { ...old, exercises }
    })
  }

  const notices = (
    <>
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
    </>
  )
  return (
    <>
      {planning && <h2 className={styles.draftTitle}>{t(($) => $.ai.draft)}</h2>}
      <div ref={reveal} className={planning ? styles.editorStack : styles.editorLayout}>
        <div className={styles.editorMain}>
          <form id={formId} ref={form} onSubmit={save}>
            <fieldset className={styles.formFields} disabled={busy || !!pending}>
              <section className={styles.editorSection} aria-labelledby={formId + '-basics'}>
                <h2 className={styles.sectionTitle} id={formId + '-basics'}>
                  {t(($) => $.basics)}
                </h2>
                <div className={styles.identityFields}>
                  <FloatingField label={t(($) => $.name)}>
                    <input
                      required
                      maxLength={100}
                      value={draft.name}
                      onChange={(event) =>
                        setDraft((old) => ({ ...old, name: event.target.value }))
                      }
                    />
                  </FloatingField>
                  <FloatingField label={t(($) => $.notes)}>
                    <textarea
                      maxLength={2000}
                      value={draft.notes}
                      onChange={(event) =>
                        setDraft((old) => ({ ...old, notes: event.target.value }))
                      }
                    />
                  </FloatingField>
                </div>
              </section>
              <section className={styles.editorSection} aria-labelledby={formId + '-exercises'}>
                <div className={styles.sectionHeading}>
                  <h2 className={styles.sectionTitle} id={formId + '-exercises'}>
                    {t(($) => $.exercises)}
                  </h2>
                  <span>{t(($) => $.exerciseCount, { count: draft.exercises.length })}</span>
                </div>
                {draft.exercises.length === 0 && (
                  <div className={styles.emptyExercises}>
                    <strong>{t(($) => $.emptyExercises)}</strong>
                    <p>{t(($) => $.emptyExercisesDescription)}</p>
                  </div>
                )}
                <ol className={styles.exerciseList} ref={list}>
                  {draft.exercises.map((item, index) => (
                    <li
                      key={item.id}
                      id={'plan-item-' + item.id}
                      className={styles.exerciseBlock}
                      data-item-id={item.id}
                      data-entering={entering.item === item.id || undefined}
                    >
                      <header className={styles.itemHeading}>
                        <span className={styles.itemIndex} aria-hidden="true">
                          {padded(index + 1)}
                        </span>
                        {item.snapshot.thumbnail && (
                          <img
                            className={styles.itemThumb}
                            src={item.snapshot.thumbnail}
                            alt=""
                            width={56}
                            height={56}
                            loading="lazy"
                          />
                        )}
                        <div className={styles.itemTitle}>
                          <h3>{exerciseName(item, getLocale())}</h3>
                          <p>
                            <RecordLabel type={item.recordType} />
                            {planning &&
                              ' · ' +
                                (item.snapshot.origin === 'SYSTEM'
                                  ? t(($) => $.sourceOfficial)
                                  : t(($) => $.sourceMine))}
                          </p>
                          {item.snapshot.provenance && (
                            <Link to={'/exercises/' + item.exerciseId + '/source'}>
                              {t(($) => $.copiedFrom, {
                                name: item.snapshot.provenance.copiedFromName,
                              })}
                            </Link>
                          )}
                        </div>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.smallButton}
                            data-move
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                          >
                            {t(($) => $.moveUp)}
                          </button>
                          <button
                            type="button"
                            className={styles.smallButton}
                            data-move
                            disabled={index === draft.exercises.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            {t(($) => $.moveDown)}
                          </button>
                          <button
                            type="button"
                            className={styles.dangerButton}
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
                          <li
                            key={setIndex}
                            className={styles.targetRow}
                            data-entering={entering.set === item.id + ':' + setIndex || undefined}
                          >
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
                                      ? {
                                          ...target,
                                          restSeconds: value === '' ? null : Number(value),
                                        }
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
                        onClick={() => {
                          setEntering({ set: item.id + ':' + item.sets.length })
                          update(index, { sets: [...item.sets, defaultTarget()] })
                        }}
                      >
                        {t(($) => $.addSet)}
                        <AddIcon />
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            </fieldset>
          </form>
          <details
            ref={addPanel}
            className={styles.addPanel}
            open={addOpen}
            onToggle={(event) => setAddOpen(event.currentTarget.open)}
          >
            <summary>{t(($) => $.addExercise)}</summary>
            <ExercisePicker
              onSelect={add}
              disabled={busy || !!pending || draft.exercises.length >= 50}
            />
          </details>
        </div>
        <aside className={styles.editorAside} aria-label={t(($) => $.overview)}>
          <dl className={styles.summary}>
            <div>
              <dt>{t(($) => $.summaryExercises)}</dt>
              <dd>
                <span key={draft.exercises.length} className={styles.figure}>
                  {draft.exercises.length}
                </span>
                <span className={styles.unit}>{t(($) => $.itemsUnit)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.summarySets)}</dt>
              <dd>
                <span key={totalSets} className={styles.figure}>
                  {totalSets}
                </span>
                <span className={styles.unit}>{t(($) => $.setsUnit)}</span>
              </dd>
            </div>
            <div>
              <dt>{t(($) => $.summaryRest)}</dt>
              <dd>
                <span key={restSeconds} className={styles.figure}>
                  {restInMinutes ? Math.round(restSeconds / 60) : restSeconds}
                </span>
                <span className={styles.unit}>
                  {restInMinutes ? t(($) => $.minutesUnit) : t(($) => $.seconds)}
                </span>
              </dd>
            </div>
          </dl>
          {!planning && draft.exercises.length > 0 && (
            <ol className={styles.outline}>
              {draft.exercises.map((item, index) => (
                <li key={item.id}>
                  <a href={'#plan-item-' + item.id}>
                    <span className={styles.outlineIndex} aria-hidden="true">
                      {padded(index + 1)}
                    </span>
                    <span className={styles.outlineName}>{exerciseName(item, getLocale())}</span>
                    <span className={styles.outlineSets}>
                      {t(($) => $.setCount, { count: item.sets.length })}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          )}
          {notices}
          <div className={styles.editorActions}>
            {!planning && (
              <button
                type="button"
                className={`${styles.smallButton} ${styles.editorAdd}`}
                disabled={busy || !!pending || draft.exercises.length >= 50}
                onClick={openPicker}
              >
                {t(($) => $.addExercise)}
                <AddIcon />
              </button>
            )}
            {!planning && (
              <ButtonLink className={styles.mobileCancel} to="/training">
                {common(($) => $.picker.cancel)}
              </ButtonLink>
            )}
            <LoadingButton
              form={formId}
              type="submit"
              className={styles.saveButton}
              busy={busy}
              busyLabel={t(($) => $.saving)}
              disabled={planning ? !planning.canSave : false}
            >
              {pending ? t(($) => $.retrySave) : t(($) => $.save)}
            </LoadingButton>
          </div>
        </aside>
      </div>
    </>
  )
}
