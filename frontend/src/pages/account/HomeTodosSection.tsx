import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { Skeleton } from '@/shared/ui/Skeleton'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { TextButton, TextButtonLink } from '@/shared/ui/TextButton'
import type { HomeTodoId, HomeTodoItem, MissingProfileField } from './homeTodos'
import styles from './HomeTodosSection.module.css'

type Layout = 'desktop' | 'mobile'

type HomeTodosSectionProps = {
  layout: Layout
  loading: boolean
  pending: HomeTodoItem[]
  completed: HomeTodoItem[]
  skippedCount: number
  busyId: HomeTodoId | null
  reportApplying: boolean
  reportDismissing: boolean
  progressionApplying: boolean
  progressionDismissing: boolean
  onApplyNutritionGoal: () => void
  onApplyWeeklyReport: () => void
  onDismissWeeklyReport: () => void
  onApplyWeeklyProgression: () => void
  onDismissWeeklyProgression: () => void
  onCalibrateAdaptiveTdee: () => void
  onClaimDailyBonus: () => void
  onSkipTodo: (id: HomeTodoId) => void
  onRestoreSkipped: () => void
}

function signedDelta(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

function PendingRingIcon() {
  return (
    <svg className={styles.stateIcon} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function DoneCheckIcon() {
  return (
    <svg className={styles.doneIcon} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="m6.8 10.3 2.1 2.1 4.4-4.6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={styles.chevron}
      data-open={open ? 'true' : undefined}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m4.5 6.25 3.5 3.5 3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function HomeTodosSection({
  layout,
  loading,
  pending,
  completed,
  skippedCount,
  busyId,
  reportApplying,
  reportDismissing,
  progressionApplying,
  progressionDismissing,
  onApplyNutritionGoal,
  onApplyWeeklyReport,
  onDismissWeeklyReport,
  onApplyWeeklyProgression,
  onDismissWeeklyProgression,
  onCalibrateAdaptiveTdee,
  onClaimDailyBonus,
  onSkipTodo,
  onRestoreSkipped,
}: HomeTodosSectionProps) {
  const { t } = useTranslation('account')
  const reveal = useReveal<HTMLElement>()
  const completedListId = useId()
  const [completedOpen, setCompletedOpen] = useState(false)

  const totalVisible = pending.length + completed.length
  const showSkeleton = loading && totalVisible === 0 && skippedCount === 0

  if (!showSkeleton && totalVisible === 0 && skippedCount === 0) {
    return null
  }

  function formatMissingFields(fields: readonly MissingProfileField[]): string {
    const names = fields.map((field) => {
      switch (field) {
        case 'gender':
          return t(($) => $.home.todos.missingFields.gender)
        case 'heightCm':
          return t(($) => $.home.todos.missingFields.heightCm)
        case 'weightKg':
          return t(($) => $.home.todos.missingFields.weightKg)
        case 'trainingGoal':
          return t(($) => $.home.todos.missingFields.trainingGoal)
      }
    })
    return names.join('、')
  }

  function categoryLabel(category: HomeTodoItem['category']): string {
    switch (category) {
      case 'goal':
        return t(($) => $.home.todos.categories.goal)
      case 'calibration':
        return t(($) => $.home.todos.categories.calibration)
      case 'training':
        return t(($) => $.home.todos.categories.training)
      case 'profile':
        return t(($) => $.home.todos.categories.profile)
      case 'points':
        return t(($) => $.home.todos.categories.points)
      case 'daily':
        return t(($) => $.home.todos.categories.daily)
    }
  }

  function copyForItem(item: HomeTodoItem): { title: string; note: string } {
    switch (item.id) {
      case 'nutrition-goal':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.nutritionGoal.doneTitle),
              note: t(($) => $.home.todos.items.nutritionGoal.doneNote, {
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.nutritionGoal.title),
              note: t(($) => $.home.todos.items.nutritionGoal.note, {
                calories: item.calories,
                protein: item.protein,
                carbs: item.carbs,
                fat: item.fat,
              }),
            }
      case 'weekly-metabolism':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.weeklyMetabolism.doneTitle),
              note: t(($) => $.home.todos.items.weeklyMetabolism.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.weeklyMetabolism.title),
              note: t(($) => $.home.todos.items.weeklyMetabolism.note, {
                tdee: item.currentTdee,
                calories: item.calories,
                delta: signedDelta(item.delta),
              }),
            }
      case 'weekly-progression':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.weeklyProgression.doneTitle),
              note: t(($) => $.home.todos.items.weeklyProgression.doneNote, {
                count: item.count,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.weeklyProgression.title, {
                count: item.count,
              }),
              note: t(($) => $.home.todos.items.weeklyProgression.note),
            }
      case 'adaptive-tdee':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.adaptiveTdee.doneTitle),
              note: t(($) => $.home.todos.items.adaptiveTdee.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.adaptiveTdee.title),
              note: t(($) => $.home.todos.items.adaptiveTdee.note, {
                tdee: item.estimatedTdee,
                calories: item.calories,
                delta: signedDelta(item.delta),
              }),
            }
      case 'body-profile':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.bodyProfile.doneTitle),
              note: t(($) => $.home.todos.items.bodyProfile.doneNote),
            }
          : {
              title: t(($) => $.home.todos.items.bodyProfile.title),
              note: t(($) => $.home.todos.items.bodyProfile.note, {
                fields: formatMissingFields(item.missingFields),
              }),
            }
      case 'first-plan':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.firstPlan.doneTitle),
              note: t(($) => $.home.todos.items.firstPlan.doneNote),
            }
          : {
              title: t(($) => $.home.todos.items.firstPlan.title),
              note: t(($) => $.home.todos.items.firstPlan.note),
            }
      case 'weekly-schedule':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.weeklySchedule.doneTitle),
              note: t(($) => $.home.todos.items.weeklySchedule.doneNote),
            }
          : {
              title: t(($) => $.home.todos.items.weeklySchedule.title),
              note: t(($) => $.home.todos.items.weeklySchedule.note),
            }
      case 'daily-checkin':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.dailyCheckin.doneTitle, {
                points: item.points,
              }),
              note: t(($) => $.home.todos.items.dailyCheckin.doneNote, {
                days: item.ttlDays,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.dailyCheckin.title, {
                points: item.points,
              }),
              note: t(($) => $.home.todos.items.dailyCheckin.note, {
                days: item.ttlDays,
              }),
            }
      case 'daily-meal':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.dailyMeal.doneTitle, {
                count: item.mealCount,
              }),
              note: t(($) => $.home.todos.items.dailyMeal.doneNote, {
                calories: item.calories,
              }),
            }
          : {
              title: t(($) => $.home.todos.items.dailyMeal.title),
              note: t(($) => $.home.todos.items.dailyMeal.note),
            }
      case 'daily-weight':
        return item.done
          ? {
              title: t(($) => $.home.todos.items.dailyWeight.doneTitle, {
                weight: item.weightKg != null ? item.weightKg.toFixed(1) : '—',
              }),
              note: t(($) => $.home.todos.items.dailyWeight.doneNote),
            }
          : {
              title: t(($) => $.home.todos.items.dailyWeight.title),
              note: t(($) => $.home.todos.items.dailyWeight.note),
            }
    }
  }

  function renderPendingActions(item: HomeTodoItem): ReactNode {
    const itemBusy = busyId === item.id
    const reportLocked = reportApplying || reportDismissing
    const progressionLocked = progressionApplying || progressionDismissing

    const skipButton = item.skippable ? (
      <TextButton
        type="button"
        tone="muted"
        size="sm"
        disabled={itemBusy}
        onClick={() => onSkipTodo(item.id)}
      >
        {t(($) => $.home.todos.skipToday)}
      </TextButton>
    ) : null

    switch (item.id) {
      case 'nutrition-goal':
        return (
          <>
            <LoadingButton
              type="button"
              size="sm"
              width="auto"
              busy={itemBusy}
              busyLabel={t(($) => $.home.todos.items.nutritionGoal.busy)}
              disabled={itemBusy}
              onClick={onApplyNutritionGoal}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.home.todos.items.nutritionGoal.primary)}
              />
            </LoadingButton>
            <TextButtonLink to="/nutrition?targets=edit" size="sm">
              {t(($) => $.home.todos.items.nutritionGoal.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
            {skipButton}
          </>
        )
      case 'weekly-metabolism':
        return (
          <>
            <LoadingButton
              type="button"
              size="sm"
              width="auto"
              busy={reportApplying}
              busyLabel={t(($) => $.home.todos.items.weeklyMetabolism.busy)}
              disabled={reportLocked}
              onClick={onApplyWeeklyReport}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.home.todos.items.weeklyMetabolism.primary)}
              />
            </LoadingButton>
            <TextButtonLink to="/progress#body" size="sm">
              {t(($) => $.home.todos.items.weeklyMetabolism.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
            <TextButton
              type="button"
              tone="muted"
              size="sm"
              disabled={reportLocked}
              onClick={onDismissWeeklyReport}
            >
              {reportDismissing
                ? t(($) => $.home.todos.dismissing)
                : t(($) => $.home.todos.dismiss)}
            </TextButton>
          </>
        )
      case 'weekly-progression':
        return (
          <>
            <LoadingButton
              type="button"
              size="sm"
              width="auto"
              busy={progressionApplying}
              busyLabel={t(($) => $.home.todos.items.weeklyProgression.busy)}
              disabled={progressionLocked}
              onClick={onApplyWeeklyProgression}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.home.todos.items.weeklyProgression.primary)}
              />
            </LoadingButton>
            <TextButtonLink to="/training#schedule" size="sm">
              {t(($) => $.home.todos.items.weeklyProgression.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
            <TextButton
              type="button"
              tone="muted"
              size="sm"
              disabled={progressionLocked}
              onClick={onDismissWeeklyProgression}
            >
              {progressionDismissing
                ? t(($) => $.home.todos.dismissing)
                : t(($) => $.home.todos.dismiss)}
            </TextButton>
          </>
        )
      case 'adaptive-tdee':
        return (
          <>
            <LoadingButton
              type="button"
              size="sm"
              width="auto"
              busy={itemBusy}
              busyLabel={t(($) => $.home.todos.items.adaptiveTdee.busy)}
              disabled={itemBusy}
              onClick={onCalibrateAdaptiveTdee}
            >
              <ArrowButtonContent
                direction="right"
                label={t(($) => $.home.todos.items.adaptiveTdee.primary)}
              />
            </LoadingButton>
            <TextButtonLink to="/progress#body" size="sm">
              {t(($) => $.home.todos.items.adaptiveTdee.secondary)}
              <ArrowIcon direction="up-right" />
            </TextButtonLink>
            {skipButton}
          </>
        )
      case 'body-profile':
        return (
          <>
            <ButtonLink variant="secondary" size="sm" width="auto" motion="rise" to="/profile">
              {t(($) => $.home.todos.items.bodyProfile.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {skipButton}
          </>
        )
      case 'first-plan':
        return (
          <>
            <ButtonLink
              variant="secondary"
              size="sm"
              width="auto"
              motion="rise"
              to="/training/plans/new"
            >
              {t(($) => $.home.todos.items.firstPlan.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {item.aiEnabled && (
              <TextButtonLink to="/training/plans/ai" size="sm">
                {t(($) => $.home.todos.items.firstPlan.secondary)}
                <ArrowIcon direction="up-right" />
              </TextButtonLink>
            )}
            {skipButton}
          </>
        )
      case 'weekly-schedule':
        return (
          <>
            <ButtonLink
              variant="secondary"
              size="sm"
              width="auto"
              motion="rise"
              to="/training#schedule"
            >
              {t(($) => $.home.todos.items.weeklySchedule.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {skipButton}
          </>
        )
      case 'daily-checkin':
        return (
          <LoadingButton
            type="button"
            size="sm"
            width="auto"
            busy={itemBusy}
            busyLabel={t(($) => $.home.todos.items.dailyCheckin.busy)}
            disabled={itemBusy}
            onClick={onClaimDailyBonus}
          >
            <ArrowButtonContent
              direction="right"
              label={t(($) => $.home.todos.items.dailyCheckin.primary, { points: item.points })}
            />
          </LoadingButton>
        )
      case 'daily-meal':
        return (
          <>
            <ButtonLink variant="secondary" size="sm" width="auto" motion="rise" to="/nutrition">
              {t(($) => $.home.todos.items.dailyMeal.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {skipButton}
          </>
        )
      case 'daily-weight':
        return (
          <>
            <ButtonLink
              variant="secondary"
              size="sm"
              width="auto"
              motion="rise"
              to="/progress#body"
            >
              {t(($) => $.home.todos.items.dailyWeight.primary)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
            {skipButton}
          </>
        )
    }
  }

  function completedLink(item: HomeTodoItem): string | null {
    switch (item.id) {
      case 'daily-meal':
        return '/nutrition'
      case 'daily-weight':
        return '/progress#body'
      default:
        return null
    }
  }

  return (
    <section
      ref={reveal}
      className={styles.section}
      data-layout={layout}
      aria-labelledby="home-todos-title"
      aria-busy={showSkeleton || undefined}
    >
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h2 id="home-todos-title">{t(($) => $.home.todos.title)}</h2>
          {totalVisible > 0 && (
            <div
              className={styles.progress}
              aria-label={t(($) => $.home.todos.progressAria, {
                completed: completed.length,
                total: totalVisible,
              })}
            >
              <span className={styles.progressText} aria-hidden="true">
                <span
                  className={styles.figure}
                  data-accent={completed.length > 0 ? 'true' : undefined}
                >
                  {completed.length}
                </span>
                <span className={styles.denom}>/{totalVisible}</span>
              </span>
              <span className={styles.segments} aria-hidden="true">
                {Array.from({ length: totalVisible }, (_, index) => (
                  <span
                    key={index}
                    className={styles.segment}
                    data-lit={index < completed.length ? 'true' : undefined}
                  />
                ))}
              </span>
            </div>
          )}
        </div>

        <div className={styles.headerControls}>
          {skippedCount > 0 && (
            <TextButton type="button" tone="muted" size="sm" onClick={onRestoreSkipped}>
              {t(($) => $.home.todos.restoreSkipped, { count: skippedCount })}
            </TextButton>
          )}
          {completed.length > 0 && (
            <TextButton
              type="button"
              tone="muted"
              size="sm"
              aria-expanded={completedOpen}
              aria-controls={completedListId}
              onClick={() => setCompletedOpen((open) => !open)}
            >
              <span>
                {completedOpen
                  ? t(($) => $.home.todos.hideCompleted)
                  : t(($) => $.home.todos.showCompleted, { count: completed.length })}
              </span>
              <ChevronIcon open={completedOpen} />
            </TextButton>
          )}
        </div>
      </div>

      {showSkeleton ? (
        <>
          <div className={styles.skeletonList} aria-hidden="true">
            {[0, 1, 2].map((slot) => (
              <div key={slot} className={styles.skeletonRow}>
                <span className={styles.skeletonIcon}>
                  <Skeleton shape="circle" />
                </span>
                <div className={styles.skeletonCopy}>
                  <span className={styles.skeletonTitle}>
                    <Skeleton />
                  </span>
                  <span className={styles.skeletonNote}>
                    <Skeleton />
                  </span>
                </div>
                <span className={styles.skeletonAction}>
                  <Skeleton shape="rectangle" />
                </span>
              </div>
            ))}
          </div>
          <span className={styles.srOnly} role="status">
            {t(($) => $.home.todos.loading)}
          </span>
        </>
      ) : (
        <>
          {pending.length > 0 ? (
            <ul className={styles.list}>
              {pending.map((item) => {
                const copy = copyForItem(item)
                return (
                  <li key={item.id} className={styles.row}>
                    <span className={styles.stateMark} aria-hidden="true">
                      <PendingRingIcon />
                    </span>
                    <div className={styles.rowBody}>
                      <div className={styles.rowHead}>
                        <span className={styles.category}>{categoryLabel(item.category)}</span>
                        <strong className={styles.rowTitle}>
                          <GlossaryText text={copy.title} />
                        </strong>
                      </div>
                      <p className={styles.rowNote}>
                        <GlossaryText text={copy.note} />
                      </p>
                    </div>
                    <div className={styles.actions}>{renderPendingActions(item)}</div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className={styles.allDoneRow} role="status">
              <span className={styles.doneMark} aria-hidden="true">
                <DoneCheckIcon />
              </span>
              <p className={styles.allDoneText}>
                {completed.length > 0
                  ? t(($) => $.home.todos.allDoneWithCount, { count: completed.length })
                  : t(($) => $.home.todos.allDone)}
              </p>
            </div>
          )}

          {completed.length > 0 && (
            <div
              id={completedListId}
              className={styles.completedCollapse}
              data-open={completedOpen ? 'true' : undefined}
              aria-hidden={!completedOpen || undefined}
              inert={!completedOpen || undefined}
            >
              <div className={styles.completedInner}>
                <ul className={styles.completedList}>
                  {completed.map((item) => {
                    const copy = copyForItem(item)
                    const href = completedLink(item)
                    return (
                      <li key={item.id} className={styles.completedRow}>
                        <span className={styles.doneMark} aria-hidden="true">
                          <DoneCheckIcon />
                        </span>
                        <div className={styles.rowBody}>
                          <div className={styles.rowHead}>
                            <span className={styles.category}>{categoryLabel(item.category)}</span>
                            <span className={styles.completedTitle}>
                              <GlossaryText text={copy.title} />
                            </span>
                          </div>
                          <p className={styles.rowNote}>
                            <GlossaryText text={copy.note} />
                          </p>
                        </div>
                        {href && (
                          <div className={styles.actions}>
                            <TextButtonLink to={href} size="sm">
                              {t(($) => $.home.todos.viewAction)}
                              <ArrowIcon direction="up-right" />
                            </TextButtonLink>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
