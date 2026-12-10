import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ProgressionItem, WeeklyProgressionView } from '@/shared/training/weeklySchedule'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import styles from './WeeklyProgressionCard.module.css'

type WeeklyProgressionCardProps = {
  progression: WeeklyProgressionView | null | undefined
  applying: boolean
  dismissing: boolean
  onApply: (progression: WeeklyProgressionView) => void
  onDismiss: (progression: WeeklyProgressionView) => void
  compact?: boolean
}

function targetChangeParts(item: ProgressionItem, kgUnit: string, repsUnit: string) {
  if (
    item.action === 'INCREASE_WEIGHT' ||
    (item.action === 'DELOAD' && item.suggestedWeight != null)
  ) {
    return {
      from: item.currentWeight != null ? `${item.currentWeight}` : '—',
      to: item.suggestedWeight != null ? `${item.suggestedWeight}` : '—',
      unit: kgUnit,
    }
  }
  return {
    from: item.currentReps != null ? `${item.currentReps}` : '—',
    to: item.suggestedReps != null ? `${item.suggestedReps}` : '—',
    unit: repsUnit,
  }
}

export function WeeklyProgressionCard({
  progression,
  applying,
  dismissing,
  onApply,
  onDismiss,
  compact = false,
}: WeeklyProgressionCardProps) {
  const { t } = useTranslation('training')

  const contextExercises = useMemo<ContextExercise[]>(
    () =>
      progression?.items.map((item) => ({
        id: item.exerciseId,
        name: item.exerciseName,
      })) ?? [],
    [progression?.items],
  )

  if (!progression || progression.status !== 'PENDING' || progression.items.length === 0) {
    return null
  }

  const visibleItems = compact ? progression.items.slice(0, 3) : progression.items

  return (
    <aside
      className={styles.card}
      data-compact={compact ? 'true' : undefined}
      aria-label={t(($) => $.weekly.progression.title)}
    >
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>{t(($) => $.weekly.progression.badge)}</span>
            <time className={styles.weekText} dateTime={progression.weekStartDate}>
              {progression.weekStartDate}
            </time>
            <span className={styles.countFigure}>{progression.items.length}</span>
          </div>
          <h3>
            <GlossaryText text={t(($) => $.weekly.progression.title)} />
          </h3>
        </div>
        <div className={styles.actions}>
          <LoadingButton
            type="button"
            size="sm"
            width="auto"
            busy={applying}
            busyLabel={t(($) => $.weekly.progression.applying)}
            disabled={applying || dismissing}
            onClick={() => onApply(progression)}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.weekly.progression.apply)} />
          </LoadingButton>
          <TextButton
            type="button"
            tone="muted"
            size="sm"
            disabled={applying || dismissing}
            onClick={() => onDismiss(progression)}
          >
            {dismissing
              ? t(($) => $.weekly.progression.dismissing)
              : t(($) => $.weekly.progression.dismiss)}
          </TextButton>
        </div>
      </div>

      <ul className={styles.list}>
        {visibleItems.map((item) => {
          const delta = targetChangeParts(
            item,
            t(($) => $.kg),
            t(($) => $.times),
          )
          return (
            <li
              key={`${item.planId}:${item.exerciseId}`}
              className={styles.item}
              data-action={item.action}
            >
              <div className={styles.itemMain}>
                <strong className={styles.itemName}>
                  <ExerciseTerm exerciseId={item.exerciseId}>{item.exerciseName}</ExerciseTerm>
                </strong>
                <span className={styles.itemPlan}>{item.planName}</span>
              </div>

              <div className={styles.itemDelta}>
                <span className={styles.deltaFrom}>{delta.from}</span>
                <ArrowIcon direction="right" className={styles.deltaArrow} />
                <strong className={styles.deltaTo}>{delta.to}</strong>
                <span className={styles.deltaUnit}>{delta.unit}</span>
              </div>

              <div className={styles.itemMeta}>
                {item.averageRpe != null && (
                  <span className={styles.rpeBadge}>
                    <GlossaryTerm term="rpe">RPE</GlossaryTerm> {item.averageRpe.toFixed(1)}
                  </span>
                )}
                {!compact && (
                  <span className={styles.reason}>
                    <GlossaryText
                      text={item.reason}
                      exercises
                      contextExercises={contextExercises}
                    />
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
