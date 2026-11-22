import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { NumberField } from '@/shared/ui/NumberField'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import { ValuesFields } from './ValuesFields'
import { defaultTarget } from './api'
import type { Adjustment, AdjustmentPreview } from './jioApi'
import styles from './Jio.module.css'

export function JioAdjustmentEditor({
  initial,
  preview,
  disabled,
  onChange,
}: {
  initial: Adjustment
  preview: AdjustmentPreview
  disabled: boolean
  onChange: (draft: Adjustment) => void
}) {
  const { t } = useTranslation('jio')
  const [draft, setDraft] = useState(initial)
  const [addOpen, setAddOpen] = useState(false)
  const protectedSets = new Set(
    preview.before.exercises.flatMap((item) =>
      item.sets.filter((set) => set.status !== 'PENDING').map((set) => set.id),
    ),
  )
  const change = (next: Adjustment) => {
    setDraft(next)
    onChange(next)
  }
  return (
    <section className={styles.editor}>
      <h3>{t(($) => $.editAdjustment)}</h3>
      <p className={styles.muted}>{t(($) => $.protected)}</p>
      {draft.exercises.map((item, i) => {
        const protectedItem = item.sets.some(
          (set) => set.setId !== null && protectedSets.has(set.setId),
        )
        const title =
          preview.after.exercises.find(
            (e) => e.id === item.workoutExerciseId && e.exerciseId === item.exerciseId,
          )?.name ??
          preview.before.exercises.find((e) => e.id === item.workoutExerciseId)?.name ??
          item.notes
        return (
          <fieldset
            key={item.workoutExerciseId ?? i}
            disabled={disabled}
            className={styles.exerciseEdit}
          >
            <legend>{title}</legend>
            {item.sets.map((set, j) => {
              const frozen = set.setId !== null && protectedSets.has(set.setId)
              const replace = (target: typeof set.target) =>
                change({
                  ...draft,
                  exercises: draft.exercises.map((e, n) =>
                    n !== i
                      ? e
                      : { ...e, sets: e.sets.map((s, k) => (k === j ? { ...s, target } : s)) },
                  ),
                })
              return (
                <div key={set.setId ?? j} className={styles.setEdit}>
                  <span>{j + 1}</span>
                  <ValuesFields
                    type={item.recordType}
                    value={set.target.values}
                    disabled={disabled || frozen}
                    onChange={(values) => replace({ ...set.target, values })}
                  />
                  <NumberField
                    label={t(($) => $.rest, { seconds: '' })}
                    unit="s"
                    picker={false}
                    min={0}
                    max={3600}
                    step={1}
                    disabled={disabled || frozen}
                    value={set.target.restSeconds ?? item.restSeconds}
                    onValueChange={(value) =>
                      replace({ ...set.target, restSeconds: value === '' ? null : Number(value) })
                    }
                  />
                  {!frozen && item.sets.length > 1 && (
                    <Button
                      variant="danger-soft"
                      size="sm"
                      width="compact"
                      onClick={() =>
                        change({
                          ...draft,
                          exercises: draft.exercises.map((e, n) =>
                            n === i ? { ...e, sets: e.sets.filter((_, k) => k !== j) } : e,
                          ),
                        })
                      }
                    >
                      {t(($) => $.removeSet)}
                    </Button>
                  )}
                </div>
              )
            })}
            <div className={styles.actions}>
              <Button
                variant="secondary"
                motion="drop"
                disabled={item.sets.length >= 30}
                onClick={() =>
                  change({
                    ...draft,
                    exercises: draft.exercises.map((e, n) =>
                      n === i
                        ? { ...e, sets: [...e.sets, { setId: null, target: defaultTarget() }] }
                        : e,
                    ),
                  })
                }
              >
                {t(($) => $.addSet)}
              </Button>
              {!protectedItem && (
                <Button
                  variant="danger-soft"
                  onClick={() =>
                    change({ ...draft, exercises: draft.exercises.filter((_, n) => n !== i) })
                  }
                >
                  {t(($) => $.removeExercise)}
                </Button>
              )}
            </div>
          </fieldset>
        )
      })}
      <Button
        variant="secondary"
        motion="drop"
        disabled={disabled || draft.exercises.length >= 50}
        onClick={() => setAddOpen(!addOpen)}
        aria-expanded={addOpen}
      >
        {t(($) => $.addExercise)}
      </Button>
      {addOpen && (
        <ExercisePicker
          disabled={disabled}
          onSelect={(choice) => {
            change({
              ...draft,
              exercises: [
                ...draft.exercises,
                {
                  workoutExerciseId: null,
                  exerciseId: choice.id,
                  recordType: choice.recordType,
                  restSeconds: 90,
                  notes: choice.name,
                  sets: Array.from({ length: 3 }, () => ({ setId: null, target: defaultTarget() })),
                },
              ],
            })
            setAddOpen(false)
          }}
        />
      )}
    </section>
  )
}
