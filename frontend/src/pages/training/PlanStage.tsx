import {useLayoutEffect, useRef, useState} from 'react'
import {Link} from 'react-router'
import {useTranslation} from 'react-i18next'
import {LoadingButton} from '@/shared/ui/LoadingButton'
import {Skeleton} from '@/shared/ui/Skeleton'
import {formatDate} from '@/shared/i18n/format'
import {getLocale} from '@/shared/i18n/i18n'
import buttonStyles from '@/shared/ui/Button.module.css'
import {PlanActions} from './PlanActions'
import {RecordLabel} from './ValuesFields'
import {exerciseName} from './exerciseName'
import type {Plan, PlanSummary} from './api'
import styles from './TrainingPage.module.css'

/** 组刻点名的总时长上限：组数再多，最后一道刻度也在此之前亮起 */
const ROLL_CALL_MS = 720
const ROLL_CALL_STEP_MS = 28

export function PlanStage({
                            summary,
                            detail,
                            busy,
                            pending,
                            atCapacity,
                            startDisabled,
                            startReason,
                            onStart,
                            onCopy,
                            onDelete,
                          }: {
  summary: PlanSummary
  detail?: Plan | 'error'
  busy: boolean
  pending?: 'start' | 'copy' | 'delete'
  atCapacity: boolean
  startDisabled: boolean
  startReason?: string
  onStart: () => void
  onCopy: () => Promise<void>
  onDelete: () => void
}) {
  const {t} = useTranslation('training')
  const [focused, setFocused] = useState<number>()
  const plan = detail && detail !== 'error' ? detail : undefined
  const emptyHint = 'empty-plan-' + summary.id

  return (
    <>
      <header className={styles.stageHead}>
        <div className={styles.stageTitle}>
          <h2 id="plan-stage-title" tabIndex={-1}>
            {summary.name}
          </h2>
          <p className={styles.updatedAt}>
            {t(($) => $.planUpdated)}{' '}
            <time dateTime={summary.updatedAt}>
              {formatDate(summary.updatedAt, getLocale(), {
                year: 'numeric',
                month: 'numeric',
                day: 'numeric',
              })}
            </time>
          </p>
        </div>
        <div className={styles.stageTools}>
          <Link
            className={`button ${buttonStyles.button} ${styles.readingLink}`}
            data-button-motion="rise"
            aria-disabled={busy || undefined}
            to={'/training/plans/' + summary.id + '/read'}
            onClick={(event) => {
              if (busy) event.preventDefault()
            }}
          >
            {t(($) => $.reading.open)}
            <span className={styles.readingArrow} aria-hidden="true">
              {[0, 1].map((index) => (
                <svg
                  key={index}
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 12 12 4M4 4h8v8"/>
                </svg>
              ))}
            </span>
          </Link>
          <Link
            className={`button ${buttonStyles.button} ${styles.editLink}`}
            data-button-motion="rise"
            aria-disabled={busy || undefined}
            to={'/training/plans/' + summary.id}
            onClick={(event) => {
              if (busy) event.preventDefault()
            }}
          >
            {t(($) => $.edit)}
          </Link>
          <PlanActions
            plan={summary}
            busy={busy}
            pending={pending}
            atCapacity={atCapacity}
            onCopy={onCopy}
            onDelete={onDelete}
          />
        </div>
      </header>
      {summary.notes && <p className={styles.notes}>{summary.notes}</p>}

      {summary.exerciseCount === 0 ? (
        <p id={emptyHint} className={styles.emptyLineup}>
          {t(($) => $.addExercisesFirst)}
        </p>
      ) : plan ? (
        <Lineup plan={plan} focused={focused} onFocus={setFocused}/>
      ) : detail === 'error' ? (
        <p className={styles.emptyLineup}>{t(($) => $.lineupUnavailable)}</p>
      ) : (
        <LineupSkeleton label={t(($) => $.loadingLineup)}/>
      )}

      <footer className={styles.stageFoot}>
        {startReason && (
          <p id="plan-start-reason" className={styles.startHint}>
            {startReason}
          </p>
        )}
        <LoadingButton
          type="button"
          className={styles.startButton}
          busy={busy && pending === 'start'}
          busyLabel={t(($) => $.startingWorkout)}
          disabled={busy || startDisabled}
          aria-describedby={
            startDisabled
              ? summary.exerciseCount === 0
                ? emptyHint
                : 'plan-start-reason'
              : undefined
          }
          onClick={onStart}
        >
          {t(($) => $.start)}
          <span className={styles.startArrow} aria-hidden="true">
            <span>→</span>
            <span>→</span>
          </span>
        </LoadingButton>
      </footer>
    </>
  )
}

function Lineup({
                  plan,
                  focused,
                  onFocus,
                }: {
  plan: Plan
  focused?: number
  onFocus: (index?: number) => void
}) {
  const {t} = useTranslation('training')
  const strip = useRef<HTMLDivElement>(null)
  const totalSets = plan.exercises.reduce((sum, item) => sum + item.sets.length, 0)
  const restSeconds = plan.exercises
    .flatMap((item) => item.sets.map((set) => set.restSeconds ?? item.restSeconds))
    .slice(0, -1)
    .reduce((sum, value) => sum + value, 0)
  const restInMinutes = restSeconds >= 60

  // 每道刻度的点名序号与节拍写入命名变量，CSS 据此错开亮起
  useLayoutEffect(() => {
    const node = strip.current
    if (!node) return
    const step = Math.min(ROLL_CALL_STEP_MS, ROLL_CALL_MS / Math.max(totalSets, 1))
    node.style.setProperty('--roll-step', `${step}ms`)
    node.querySelectorAll<HTMLElement>('[data-tick]').forEach((tick, index) => {
      tick.style.setProperty('--roll-index', String(index))
    })
  }, [plan, totalSets])

  return (
    <>
      <dl className={styles.readings}>
        <div>
          <dt>{t(($) => $.summaryExercises)}</dt>
          <dd>
            <span className={styles.figure}>{plan.exercises.length}</span>
            <span className={styles.unit}>{t(($) => $.itemsUnit)}</span>
          </dd>
        </div>
        <div>
          <dt>{t(($) => $.summarySets)}</dt>
          <dd>
            <span className={styles.figure}>{totalSets}</span>
            <span className={styles.unit}>{t(($) => $.setsUnit)}</span>
          </dd>
        </div>
        <div>
          <dt>{t(($) => $.summaryRest)}</dt>
          <dd>
            <span className={styles.figure}>
              {restInMinutes ? Math.round(restSeconds / 60) : restSeconds}
            </span>
            <span className={styles.unit}>
              {restInMinutes ? t(($) => $.minutesUnit) : t(($) => $.seconds)}
            </span>
          </dd>
        </div>
      </dl>

      <div ref={strip} className={styles.tally} aria-hidden="true">
        {plan.exercises.map((item, index) => (
          <span
            key={item.id}
            className={styles.tallyGroup}
            data-active={focused === index || undefined}
          >
            {item.sets.map((_, set) => (
              <span key={set} className={styles.tick} data-tick/>
            ))}
          </span>
        ))}
      </div>

      <h3 className={styles.lineupTitle}>{t(($) => $.lineup)}</h3>
      <ol className={styles.lineup} onPointerLeave={() => onFocus(undefined)}>
        {plan.exercises.map((item, index) => (
          <li
            key={item.id}
            data-active={focused === index || undefined}
            onPointerEnter={() => onFocus(index)}
          >
            <span className={styles.lineupIndex} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {item.snapshot.thumbnail ? (
              <img className={styles.lineupThumb} src={item.snapshot.thumbnail} alt=""/>
            ) : (
              <span className={styles.lineupThumb} aria-hidden="true"/>
            )}
            <span className={styles.lineupName}>
              <strong>{exerciseName(item, getLocale())}</strong>
              <span>
                <RecordLabel type={item.recordType}/>
              </span>
            </span>
            <span className={styles.lineupSets}>
              {t(($) => $.setCount, {count: item.sets.length})}
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

function LineupSkeleton({label}: { label: string }) {
  return (
    <div className={styles.lineupSkeleton} role="status" aria-label={label}>
      <Skeleton/>
      <Skeleton/>
      <Skeleton/>
      <Skeleton/>
    </div>
  )
}
