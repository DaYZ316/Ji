import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { MuscleDistributionChart } from '@/shared/training/MuscleDistributionChart'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, requestJson } from '@/shared/api/client'
import { getLocale } from '@/shared/i18n/i18n'
import { formatDate } from '@/shared/i18n/format'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { AiEditButton } from '@/shared/jio/aiEdit/AiEditButton'
import { EditActionMenu } from '@/shared/jio/aiEdit/EditActionMenu'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { Pagination } from '@/shared/ui/Pagination'
import { TextButton } from '@/shared/ui/TextButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { TrashIcon } from '@/shared/ui/TrashIcon'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useTrainingMutation } from './useTrainingResource'
import { useHistoryResource } from './useHistoryResource'
import {
  type CalendarDay,
  type History,
  type HistoryCalendar,
  type MuscleDistribution,
  type PlanSummary,
  type Session,
  type SetType,
  stamp,
  type Stamp,
  workoutPath,
  write,
} from './api'
import {
  calendarDate,
  historyLocation,
  initialHistoryDay,
  localDay,
  monthCells,
  monthTotals,
  readHistorySelection,
  shiftMonth,
  trainingHistoryAnchor,
  validDay,
} from './historyCalendar'
import {
  adjacentDays,
  elapsed,
  exerciseProgress,
  exerciseVolume,
  heatLevel,
  nearestDay,
  sameLocalDay,
  sessionSummary,
  statusTotals,
} from './historySummary'
import { exerciseName } from './exerciseName'
import { valueFields } from './values'
import { useWorkoutAiReport } from './useWorkoutAiReport'
import { WorkoutAiReportCard } from './WorkoutAiReportCard'
import { WorkoutDateDialog, type WorkoutDateTarget } from './WorkoutDateDialog'
import styles from './TrainingHistory.module.css'

type Entry = History['items'][number]
type Direction = 'forward' | 'back'
type ExpandedRecord = { id: string; key: string; revision: number }
const statuses = ['COMPLETED', 'ENDED_EARLY', 'ABANDONED'] as const
const statusFields = ['completed', 'endedEarly', 'abandoned'] as const
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const DESKTOP_WORKSPACE_QUERY = '(min-width: 960px)'

function subscribeDesktopWorkspace(onStoreChange: () => void) {
  const media = window.matchMedia(DESKTOP_WORKSPACE_QUERY)
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

function getDesktopWorkspace() {
  return window.matchMedia(DESKTOP_WORKSPACE_QUERY).matches
}

/** 标题已在阅读区上半屏内时不滚动，避免打断当前阅读位置。 */
function bringIntoView(node: HTMLElement | null) {
  if (!node) return
  const margin = parseFloat(getComputedStyle(node).scrollMarginTop) || 0
  const top = node.getBoundingClientRect().top
  if (top >= margin && top <= window.innerHeight * 0.5) return
  node.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' })
}

function DurationFigure({ ms }: { ms: number }) {
  const { t } = useTranslation('training')
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) {
    return (
      <span className={styles.dayStatFallback}>{t(($) => $.calendar.durationUnderMinute)}</span>
    )
  }
  if (minutes < 60) {
    return (
      <span className={styles.durationValue}>
        <span className={styles.durationNumber}>{minutes}</span>
        <span className={styles.durationUnit}>{t(($) => $.calendar.durationMinutesUnit)}</span>
      </span>
    )
  }
  const hours = Math.floor(minutes / 60)
  const restMinutes = minutes % 60
  return (
    <span className={styles.durationValue}>
      <span className={styles.durationNumber}>{hours}</span>
      <span className={styles.durationUnit}>{t(($) => $.calendar.durationHourUnit)}</span>
      {restMinutes > 0 && (
        <>
          <span className={styles.durationNumber}>{restMinutes}</span>
          <span className={styles.durationUnit}>{t(($) => $.calendar.durationMinuteUnit)}</span>
        </>
      )}
    </span>
  )
}

function useFormatDuration() {
  const { t } = useTranslation('training')
  return (ms: number) => {
    const minutes = Math.floor(ms / 60000)
    if (minutes < 1) return t(($) => $.calendar.durationUnderMinute)
    if (minutes < 60) return t(($) => $.calendar.durationMinutes, { count: minutes })
    return t(($) => $.calendar.durationHours, {
      hours: Math.floor(minutes / 60),
      minutes: minutes % 60,
    })
  }
}

export function TrainingHistory({
  plans,
  onQuickLog,
}: {
  plans?: readonly PlanSummary[]
  onQuickLog?: (initialDate: string) => void
} = {}) {
  const { t } = useTranslation('training')
  const headingReveal = useReveal<HTMLHeadingElement>()
  const calendarReveal = useReveal<HTMLElement>()
  const dayPlaceholderReveal = useReveal<HTMLElement>()
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const today = localDay()
  const hasQuickLogPlans = (plans ?? []).some((plan) => plan.exerciseCount > 0)
  const locale = getLocale()
  const listSeparator = locale === 'zh-CN' ? '、' : ', '
  const clauseSeparator = locale === 'zh-CN' ? '，' : ', '
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const selection = readHistorySelection(new URLSearchParams(search))
  const month = selection.month ?? today.slice(0, 7)
  const page = selection.page
  const [revision, setRevision] = useState(0)
  const [muscleDays, setMuscleDays] = useState<7 | 30>(7)
  const [details] = useState(() => new Map<string, Session>())
  const [focusDay, setFocusDay] = useState<string>()
  const [expanded, setExpanded] = useState<ExpandedRecord>()
  const [muscleDocked, setMuscleDocked] = useState(false)
  const desktopWorkspace = useSyncExternalStore(
    subscribeDesktopWorkspace,
    getDesktopWorkspace,
    () => true,
  )
  const transition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const muscleTransition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const undockTimer = useRef<number>(undefined)
  const calendarTable = useRef<HTMLTableElement>(null)
  const focusAfterRender = useRef(false)
  const revealDay = useRef(false)
  const calendar = useHistoryResource<HistoryCalendar>(
    workoutPath() + '/calendar?' + new URLSearchParams({ month, timeZone }).toString(),
    revision,
  )
  const muscleStats = useHistoryResource<MuscleDistribution>(
    workoutPath() +
      '/stats/muscles?' +
      new URLSearchParams({ days: String(muscleDays), timeZone }).toString(),
    revision,
  )
  const date =
    selection.date ?? (calendar.data && initialHistoryDay(month, today, calendar.data.days))
  const viewKey = date ? date + ':' + String(page).padStart(7, '0') : ''
  const expandedId =
    date && expanded?.revision === revision && expanded.key === viewKey ? expanded.id : undefined
  const isMuscleDocked = desktopWorkspace && muscleDocked
  const totals = calendar.data ? monthTotals(calendar.data.days) : undefined
  const status = calendar.data ? statusTotals(calendar.data.days) : undefined
  const maxSets = calendar.data
    ? Math.max(0, ...calendar.data.days.map((day) => day.completedSets))
    : 0
  const cells = monthCells(month)
  const activeDay = focusDay?.startsWith(month + '-') ? focusDay : (date ?? month + '-01')
  const navigateHistory = useCallback(
    (selection: Record<string, string>, replace = false) => {
      const params = new URLSearchParams(search)
      for (const key of ['month', 'date', 'page']) {
        const value = selection[key]
        if (value === undefined) params.delete(key)
        else params.set(key, value)
      }
      void navigate({ search: params.toString(), hash }, { preventScrollReset: true, replace })
    },
    [hash, navigate, search],
  )
  const refresh = useCallback(() => {
    details.clear()
    setRevision((value) => value + 1)
  }, [details])

  const runMuscleTransition = useCallback((apply: () => void) => {
    muscleTransition.current?.skipTransition()
    const root = document.documentElement
    if (
      !document.startViewTransition ||
      root.matches(
        '[data-startup], [data-theme-transition], [data-route-transition], [data-history-turn]',
      ) ||
      reducedMotion()
    ) {
      muscleTransition.current = null
      root.removeAttribute('data-history-muscle-move')
      apply()
      return
    }
    root.setAttribute('data-history-muscle-move', '')
    const motion = document.startViewTransition(() => {
      if (muscleTransition.current === motion) flushSync(apply)
    })
    muscleTransition.current = motion
    const cleanup = () => {
      if (muscleTransition.current !== motion) return
      muscleTransition.current = null
      root.removeAttribute('data-history-muscle-move')
    }
    void motion.ready.catch(() => motion.skipTransition())
    void motion.finished.then(cleanup, cleanup)
  }, [])

  useEffect(() => {
    if (!date) return
    const params = new URLSearchParams(search)
    if (
      params.get('month') === month &&
      params.get('date') === date &&
      params.get('page') === String(page)
    )
      return
    navigateHistory({ month, date, page: String(page) }, true)
  }, [date, month, page, search, navigateHistory])

  useEffect(() => {
    window.addEventListener('ji:agent-data-updated', refresh)
    window.addEventListener('ji:workout-updated', refresh)
    return () => {
      window.removeEventListener('ji:agent-data-updated', refresh)
      window.removeEventListener('ji:workout-updated', refresh)
    }
  }, [refresh])

  useEffect(
    () => () => {
      window.clearTimeout(undockTimer.current)
      muscleTransition.current?.skipTransition()
      muscleTransition.current = null
      document.documentElement.removeAttribute('data-history-muscle-move')
      transition.current?.skipTransition()
      transition.current = null
      document.documentElement.removeAttribute('data-history-turn')
    },
    [],
  )

  useEffect(() => {
    if (expandedId) {
      window.clearTimeout(undockTimer.current)
      return
    }
    if (!muscleDocked) return
    const delay = reducedMotion() || !desktopWorkspace ? 0 : 360
    undockTimer.current = window.setTimeout(() => {
      undockTimer.current = undefined
      if (!window.matchMedia(DESKTOP_WORKSPACE_QUERY).matches) {
        setMuscleDocked(false)
        return
      }
      runMuscleTransition(() => setMuscleDocked(false))
    }, delay)
    return () => window.clearTimeout(undockTimer.current)
  }, [expandedId, muscleDocked, desktopWorkspace, runMuscleTransition])

  // 方向键移动后把焦点交给新的日期按钮；跨月时等新月历渲染完成。
  useEffect(() => {
    if (!focusAfterRender.current || !calendar.data) return
    const node = calendarTable.current?.querySelector<HTMLElement>(`[data-day="${activeDay}"]`)
    if (!node) return
    focusAfterRender.current = false
    node.focus()
  })

  useEffect(() => {
    if (!revealDay.current) return
    revealDay.current = false
    const frame = requestAnimationFrame(() =>
      bringIntoView(document.getElementById('history-day-title')),
    )
    return () => cancelAnimationFrame(frame)
  }, [date])

  function selectDate(value: string) {
    setFocusDay(value)
    if (window.matchMedia('(max-width: 959px)').matches) revealDay.current = true
    navigateHistory({ month, date: value, page: '0' })
  }

  function handleExpandedChange(next: ExpandedRecord | undefined) {
    if (next) {
      window.clearTimeout(undockTimer.current)
      if (desktopWorkspace && !muscleDocked) {
        runMuscleTransition(() => {
          setExpanded(next)
          setMuscleDocked(true)
        })
        return
      }
      setExpanded(next)
      setMuscleDocked(true)
      return
    }
    setExpanded(undefined)
  }

  function turnMonth(value: string, day?: string) {
    const apply = () =>
      navigateHistory(day ? { month: value, date: day, page: '0' } : { month: value })
    muscleTransition.current?.skipTransition()
    muscleTransition.current = null
    document.documentElement.removeAttribute('data-history-muscle-move')
    transition.current?.skipTransition()
    const root = document.documentElement
    if (
      !document.startViewTransition ||
      root.matches('[data-startup], [data-theme-transition], [data-route-transition]') ||
      reducedMotion()
    ) {
      transition.current = null
      root.removeAttribute('data-history-turn')
      apply()
      return
    }
    root.setAttribute('data-history-turn', value < month ? 'back' : 'forward')
    const motion = document.startViewTransition(() => {
      if (transition.current === motion) flushSync(apply)
    })
    transition.current = motion
    const cleanup = () => {
      if (transition.current !== motion) return
      transition.current = null
      root.removeAttribute('data-history-turn')
    }
    void motion.ready.catch(() => motion.skipTransition())
    void motion.finished.then(cleanup, cleanup)
  }

  function goThisMonth() {
    if (month === today.slice(0, 7) && calendar.data)
      selectDate(initialHistoryDay(month, today, calendar.data.days))
    else turnMonth(today.slice(0, 7))
  }

  function moveFocus(event: KeyboardEvent<HTMLTableElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const current =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>('[data-day]')?.dataset.day
        : undefined
    if (!current) return
    const next = calendarDate(current)
    const weekday = (next.getDay() + 6) % 7
    let value: string
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown': {
        const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
        next.setDate(next.getDate() + offset)
        value = localDay(next)
        break
      }
      case 'Home':
        next.setDate(next.getDate() - weekday)
        value = localDay(next)
        break
      case 'End':
        next.setDate(next.getDate() + 6 - weekday)
        value = localDay(next)
        break
      case 'PageUp':
      case 'PageDown': {
        const target = shiftMonth(current.slice(0, 7), event.key === 'PageUp' ? -1 : 1)
        const last = monthCells(target).filter(Boolean).at(-1) ?? target + '-01'
        const candidate = target + current.slice(7)
        value = candidate > last ? last : candidate
        break
      }
      default:
        return
    }
    event.preventDefault()
    if (!validDay(value)) return
    focusAfterRender.current = true
    setFocusDay(value)
    if (!value.startsWith(month + '-')) turnMonth(value.slice(0, 7), value)
  }

  return (
    <section className={styles.history} aria-labelledby={trainingHistoryAnchor}>
      <h2 ref={headingReveal} id={trainingHistoryAnchor} className={styles.heading}>
        {t(($) => $.history)}
      </h2>
      <div className={styles.workspace} data-muscle-docked={isMuscleDocked || undefined}>
        <section
          ref={calendarReveal}
          className={styles.calendarPanel}
          aria-label={t(($) => $.calendar.month)}
        >
          <div className={styles.monthHeading}>
            <h3 aria-live="polite">
              {formatDate(calendarDate(month).toISOString(), getLocale(), {
                year: 'numeric',
                month: 'long',
              })}
            </h3>
            <div className={styles.monthActions}>
              <Button
                variant="secondary"
                shape="circle"
                className={styles.monthArrow}
                disabled={month === '0001-01'}
                aria-label={t(($) => $.calendar.previousMonth)}
                onClick={() => turnMonth(shiftMonth(month, -1))}
              >
                <HistoryIcon kind="previous" />
              </Button>
              <Button
                variant="secondary"
                shape="circle"
                className={styles.monthArrow}
                disabled={month === '9999-12'}
                aria-label={t(($) => $.calendar.nextMonth)}
                onClick={() => turnMonth(shiftMonth(month, 1))}
              >
                <HistoryIcon kind="next" />
              </Button>
            </div>
          </div>
          <LoadingRegion
            pending={!calendar.loaded}
            label={t(($) => $.loadingHistory)}
            fallback={<CalendarSkeleton cells={cells} />}
          >
            {calendar.data && totals && status && (
              <>
                <dl className={styles.monthStats} aria-describedby="history-month-summary-note">
                  {(
                    [
                      [t(($) => $.calendar.recordDays), totals.days],
                      [t(($) => $.calendar.records), totals.records],
                      [t(($) => $.calendar.monthSets), totals.sets],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <RollingFigure value={value} />
                      </dd>
                    </div>
                  ))}
                </dl>
                <p id="history-month-summary-note" className={styles.srOnly}>
                  {t(($) => $.calendar.monthNote)}
                </p>
                <div className={styles.distribution}>
                  <div className={styles.distributionBar} aria-hidden="true">
                    {statuses.map(
                      (item, i) =>
                        status[statusFields[i]] > 0 && (
                          <span
                            key={item}
                            data-status={item}
                            ref={(node) => {
                              node?.style.setProperty(
                                '--segment-grow',
                                String(status[statusFields[i]]),
                              )
                            }}
                          />
                        ),
                    )}
                  </div>
                  <ul className={styles.legend} aria-label={t(($) => $.calendar.legend)}>
                    {statuses.map((item, i) => (
                      <li key={item}>
                        <span className={styles.mark} data-status={item} aria-hidden="true" />
                        {t(($) => $.statuses[item])}
                        <strong>
                          <RollingFigure value={status[statusFields[i]]} />
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>
                <table ref={calendarTable} className={styles.calendar} onKeyDown={moveFocus}>
                  <caption className={styles.srOnly}>{t(($) => $.calendar.month)}</caption>
                  <thead>
                    <tr>
                      {Array.from({ length: 7 }, (_, index) => (
                        <th key={index} scope="col">
                          {formatDate(new Date(2026, 10, 2 + index).toISOString(), getLocale(), {
                            weekday: 'short',
                          })}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: cells.length / 7 }, (_, week) => (
                      <tr key={week}>
                        {cells.slice(week * 7, week * 7 + 7).map((day, column) => {
                          const entry = calendar.data?.days.find((item) => item.date === day)
                          const stateText = entry
                            ? statuses
                                .filter((_, i) => entry[statusFields[i]] > 0)
                                .map((item) => t(($) => $.statuses[item]))
                                .join(listSeparator)
                            : ''
                          return (
                            <td key={day ?? column}>
                              {day && (
                                <button
                                  type="button"
                                  className={styles.day}
                                  data-day={day}
                                  data-heat={heatLevel(entry?.completedSets ?? 0, maxSets)}
                                  tabIndex={day === activeDay ? 0 : -1}
                                  aria-pressed={day === date}
                                  aria-current={day === today ? 'date' : undefined}
                                  aria-label={t(($) => $.calendar.dayLabel, {
                                    date: formatDate(calendarDate(day).toISOString(), getLocale(), {
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric',
                                    }),
                                    count: entry?.recordCount ?? 0,
                                    states: stateText ? clauseSeparator + stateText : '',
                                    today:
                                      day === today
                                        ? clauseSeparator + t(($) => $.calendar.today)
                                        : '',
                                    selected:
                                      day === date
                                        ? clauseSeparator + t(($) => $.calendar.selected)
                                        : '',
                                  })}
                                  onClick={() => selectDate(day)}
                                >
                                  <span className={styles.dayNumber}>{Number(day.slice(-2))}</span>
                                  <span className={styles.dayMarks} aria-hidden="true">
                                    {statuses.map(
                                      (item, i) =>
                                        entry &&
                                        entry[statusFields[i]] > 0 && (
                                          <span
                                            key={item}
                                            className={styles.mark}
                                            data-status={item}
                                          />
                                        ),
                                    )}
                                    {entry && entry.recordCount > 1 && (
                                      <span className={styles.dayCount}>
                                        {entry.recordCount > 9 ? '9+' : entry.recordCount}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </LoadingRegion>
          <div className={styles.calendarFooter}>
            <TextButton className={styles.thisMonth} onClick={goThisMonth}>
              {t(($) => $.calendar.thisMonth)}
            </TextButton>
          </div>
        </section>
        {date ? (
          <DayRecords
            month={month}
            date={date}
            page={page}
            timeZone={timeZone}
            revision={revision}
            cache={details}
            day={calendar.data?.days.find((item) => item.date === date)}
            days={calendar.data?.days}
            isCurrentMonth={month === today.slice(0, 7)}
            canQuickLog={!!onQuickLog && hasQuickLogPlans && date <= today}
            onQuickLog={onQuickLog ? () => onQuickLog(date) : undefined}
            expandedId={expandedId}
            onExpandedChange={handleExpandedChange}
            onSelectDate={selectDate}
            onThisMonth={goThisMonth}
            onRefresh={refresh}
            onDateMoved={(newDate) => {
              refresh()
              if (newDate !== date) {
                navigateHistory({ month: newDate.slice(0, 7), date: newDate, page: '0' })
              }
            }}
            onPageChange={(next, replace = false) =>
              navigateHistory({ month, date, page: String(next) }, replace)
            }
          />
        ) : (
          <section className={styles.dayPanel} aria-label={t(($) => $.calendar.dayRecords)}>
            {!calendar.loaded && (
              <>
                <div className={styles.dayOverview}>
                  <div ref={dayPlaceholderReveal} className={styles.dayHeading} aria-hidden="true">
                    <span className={styles.dayTitleSkeleton}>
                      <Skeleton />
                    </span>
                  </div>
                  <DayStatsSkeleton />
                </div>
                <HistoryListSkeleton />
              </>
            )}
          </section>
        )}
        <section className={styles.musclePanel} aria-labelledby="history-muscle-stats-title">
          <div className={styles.musclePanelHeader}>
            <div>
              <h3 id="history-muscle-stats-title">{t(($) => $.muscleStats.title)}</h3>
              {muscleStats.data && (
                <p className={styles.musclePanelMeta}>
                  {t(($) => $.muscleStats.workoutsCount, { count: muscleStats.data.workoutCount })}
                </p>
              )}
            </div>
            <div className={styles.muscleRange}>
              <SegmentedControl
                label={t(($) => $.muscleStats.rangeLabel)}
                value={String(muscleDays)}
                options={[
                  { value: '7', label: t(($) => $.muscleStats.days7) },
                  { value: '30', label: t(($) => $.muscleStats.days30) },
                ]}
                onChange={(value) => setMuscleDays(value === '30' ? 30 : 7)}
                variant="option"
              />
            </div>
          </div>
          <LoadingRegion
            pending={!muscleStats.loaded}
            label={t(($) => $.loadingHistory)}
            fallback={<MuscleStatsSkeleton />}
          >
            <MuscleDistributionChart
              compact={isMuscleDocked}
              title={
                muscleDays === 7 ? t(($) => $.muscleStats.days7) : t(($) => $.muscleStats.days30)
              }
              unitLabel={t(($) => $.setsUnit)}
              emptyLabel={t(($) => $.muscleStats.empty)}
              totalOverride={muscleStats.data?.totalEffectiveSets}
              primaryLegendLabel={t(($) => $.report.primaryLegend)}
              secondaryLegendLabel={t(($) => $.report.secondaryLegend)}
              items={(muscleStats.data?.muscles ?? []).map((entry) => ({
                key: entry.muscle,
                label: muscleDisplayName(entry.muscle, t),
                primarySets: entry.primarySets,
                secondarySets: entry.secondarySets,
              }))}
            />
          </LoadingRegion>
        </section>
      </div>
    </section>
  )
}

function DayRecords({
  month,
  date,
  page,
  timeZone,
  revision,
  cache,
  day,
  days,
  isCurrentMonth,
  canQuickLog,
  onQuickLog,
  expandedId,
  onExpandedChange,
  onSelectDate,
  onThisMonth,
  onRefresh,
  onDateMoved,
  onPageChange,
}: {
  month: string
  date: string
  page: number
  timeZone: string
  revision: number
  cache: Map<string, Session>
  day?: CalendarDay
  days?: CalendarDay[]
  isCurrentMonth: boolean
  canQuickLog: boolean
  onQuickLog?: () => void
  expandedId?: string
  onExpandedChange: (next: ExpandedRecord | undefined) => void
  onSelectDate: (date: string) => void
  onThisMonth: () => void
  onRefresh: () => void
  onDateMoved: (newDate: string) => void
  onPageChange: (page: number, replace?: boolean) => void
}) {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const formatDuration = useFormatDuration()
  const dayHeadingReveal = useReveal<HTMLElement>()
  const viewKey = date + ':' + String(page).padStart(7, '0')
  const history = useHistoryResource<History>(
    workoutPath() +
      '?' +
      new URLSearchParams({ date, timeZone, page: String(page), size: '10' }).toString(),
    revision,
  )
  // 新日期或新页读取期间继续显示上一份列表，到达后按前后方向接入。
  const [shown, setShown] = useState<{ key: string; data: History; direction: Direction }>()
  if (history.data && shown?.data !== history.data) {
    setShown({
      key: viewKey,
      data: history.data,
      direction: shown && viewKey < shown.key ? 'back' : 'forward',
    })
  }
  const [title, setTitle] = useState<{ date: string; direction: Direction }>({
    date,
    direction: 'forward',
  })
  if (title.date !== date) setTitle({ date, direction: date < title.date ? 'back' : 'forward' })
  const data = shown?.data
  const pending = !history.loaded && !!data
  const detail = useHistoryResource<Session>(
    expandedId ? workoutPath(expandedId) : undefined,
    revision,
    cache,
  )
  const [target, setTarget] = useState<Entry>()
  const [deleting, setDeleting] = useState(false)
  const [dateTarget, setDateTarget] = useState<WorkoutDateTarget>()
  const [dateOpen, setDateOpen] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; revision: number }>()
  const removingId = removing?.revision === revision ? removing.id : undefined
  const heading = useRef<HTMLHeadingElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const focusAfterDelete = useRef(false)
  const prefetchTimer = useRef<number>(undefined)
  const revisionRef = useRef(revision)
  useEffect(() => {
    revisionRef.current = revision
  }, [revision])
  useEffect(() => () => window.clearTimeout(prefetchTimer.current), [])
  // 切换展开记录时若上方记录收起导致当前项滚出视口，则温和拉回可见区。
  useEffect(() => {
    if (!expandedId) return
    const frame = requestAnimationFrame(() => {
      const node = listRef.current?.querySelector<HTMLElement>(`[data-record-id="${expandedId}"]`)
      if (!node) return
      const margin = parseFloat(getComputedStyle(heading.current ?? node).scrollMarginTop) || 0
      const rect = node.getBoundingClientRect()
      if (rect.top < margin || rect.top > window.innerHeight) {
        node.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [expandedId])
  useEffect(() => {
    if (!deleting && focusAfterDelete.current) {
      focusAfterDelete.current = false
      heading.current?.focus({ preventScroll: true })
    }
  }, [deleting])
  // 删除成功后先收起该行，再刷新列表与月历。
  useEffect(() => {
    if (!removing) return
    const timer = window.setTimeout(onRefresh, reducedMotion() ? 0 : 280)
    return () => window.clearTimeout(timer)
  }, [removing, onRefresh])
  const lastPage = history.data ? Math.max(0, history.data.totalPages - 1) : undefined
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) onPageChange(lastPage, true)
  }, [lastPage, page, onPageChange])
  const returnTo = historyLocation(month, date, page)
  const recordQuery = new URLSearchParams({ returnTo }).toString()
  const adjacent: { previous?: string; next?: string } = days ? adjacentDays(days, date) : {}
  const nearest =
    days &&
    nearestDay(
      days.filter((item) => item.date !== date),
      date,
    )
  const items = data?.items ?? []
  const pageDuration = items.reduce((sum, item) => sum + elapsed(item.startedAt, item.endedAt), 0)
  const daySets = day?.completedSets ?? items.reduce((sum, item) => sum + item.completedSets, 0)

  function step(value: string | undefined) {
    if (!value || !days) return
    const next = adjacentDays(days, value)
    if (!next.previous || !next.next) heading.current?.focus({ preventScroll: true })
    onSelectDate(value)
  }

  function changePage(next: number) {
    heading.current?.focus({ preventScroll: true })
    bringIntoView(heading.current)
    onPageChange(next)
  }

  function prefetch(id: string) {
    window.clearTimeout(prefetchTimer.current)
    const path = workoutPath(id)
    if (cache.has(path)) return
    prefetchTimer.current = window.setTimeout(() => {
      const started = revisionRef.current
      requestJson<Session>(path).then(
        (session) => {
          if (revisionRef.current === started && !cache.has(path)) cache.set(path, session)
        },
        () => undefined,
      )
    }, 150)
  }

  const dateIso = calendarDate(date).toISOString()
  const formattedDay = formatDate(dateIso, getLocale(), { month: 'long', day: 'numeric' })
  const formattedWeekday = formatDate(dateIso, getLocale(), { weekday: 'short' })

  return (
    <section
      className={styles.dayPanel}
      aria-labelledby="history-day-title"
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
    >
      <div className={styles.dayOverview}>
        <header ref={dayHeadingReveal} className={styles.dayHeading}>
          <h3 id="history-day-title" ref={heading} tabIndex={-1} aria-live="polite">
            <span key={date} className={styles.dayTitle} data-direction={title.direction}>
              <span className={styles.dayDate}>{formattedDay}</span>
              <span className={styles.dayWeekday}>{formattedWeekday}</span>
            </span>
          </h3>
          {(canQuickLog || (days && days.length > 0)) && (
            <div className={styles.dayHeaderTools}>
              {canQuickLog && onQuickLog && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  width="compact"
                  motion="rise"
                  disabled={deleting || dateOpen || !!removingId}
                  onClick={onQuickLog}
                >
                  {t(($) => $.quickLog.action)}
                </Button>
              )}
              {days && days.length > 0 && (
                <div className={styles.monthActions}>
                  <Button
                    variant="secondary"
                    shape="circle"
                    size="sm"
                    className={styles.dayNavButton}
                    disabled={!adjacent.previous}
                    aria-label={t(($) => $.calendar.previousDay)}
                    onClick={() => step(adjacent.previous)}
                  >
                    <ArrowIcon direction="left" className={styles.dayNavIcon} strokeWidth="2" />
                  </Button>
                  <Button
                    variant="secondary"
                    shape="circle"
                    size="sm"
                    className={styles.dayNavButton}
                    disabled={!adjacent.next}
                    aria-label={t(($) => $.calendar.nextDay)}
                    onClick={() => step(adjacent.next)}
                  >
                    <ArrowIcon direction="right" className={styles.dayNavIcon} strokeWidth="2" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </header>
        {!history.loaded && !data ? (
          <DayStatsSkeleton />
        ) : (
          data &&
          data.totalElements > 0 && (
            <dl className={styles.dayStats} aria-label={t(($) => $.calendar.dayStats)}>
              <div>
                <dt>{t(($) => $.calendar.dayWorkouts)}</dt>
                <dd className={styles.dayStatPrimary}>
                  <span className={styles.statNumber}>
                    <RollingFigure value={data.totalElements} />
                  </span>
                </dd>
              </div>
              <div>
                <dt>{t(($) => $.calendar.daySets)}</dt>
                <dd>
                  <span className={styles.statNumber}>
                    <RollingFigure value={daySets} />
                  </span>
                </dd>
              </div>
              <div>
                <dt>
                  {data.totalPages > 1
                    ? t(($) => $.calendar.pageDuration)
                    : t(($) => $.calendar.dayDuration)}
                </dt>
                <dd>
                  <RollingFigure
                    value={Math.floor(pageDuration / 60000)}
                    render={(mins) => <DurationFigure ms={Number(mins) * 60000} />}
                  />
                </dd>
              </div>
            </dl>
          )
        )}
      </div>
      <LoadingRegion
        pending={!history.loaded && !data}
        label={t(($) => $.loadingHistory)}
        fallback={<HistoryListSkeleton />}
      >
        {data?.totalElements === 0 && shown && (
          <div key={shown.key} className={styles.empty} data-direction={shown.direction}>
            <h4>{t(($) => $.calendar.noRecords)}</h4>
            <p>
              {nearest || !days
                ? t(($) => $.calendar.noRecordsHint)
                : t(($) => $.calendar.noMonthRecordsHint)}
            </p>
            {nearest ? (
              <Button
                variant="secondary"
                motion="rise"
                disabled={pending}
                onClick={() => onSelectDate(nearest)}
              >
                {t(($) => $.calendar.nearestRecord)}
              </Button>
            ) : (
              days &&
              !isCurrentMonth && (
                <Button variant="secondary" motion="rise" disabled={pending} onClick={onThisMonth}>
                  {t(($) => $.calendar.thisMonth)}
                </Button>
              )
            )}
          </div>
        )}
        {!!items.length && shown && (
          <ol
            ref={listRef}
            key={shown.key}
            className={styles.records}
            data-direction={shown.direction}
            inert={pending}
          >
            {items.map((item) => {
              const open = expandedId === item.id
              const session = cache.get(workoutPath(item.id))
              const recordUrl = workoutRoute(item.id) + '?' + recordQuery
              const detailId = 'history-record-detail-' + item.id
              return (
                <li
                  key={item.id}
                  className={styles.record}
                  data-record-id={item.id}
                  data-status={item.status}
                  data-open={open || undefined}
                  data-removing={removingId === item.id || undefined}
                >
                  <div className={styles.recordHeader}>
                    <button
                      type="button"
                      className={styles.recordTrigger}
                      aria-expanded={open}
                      aria-controls={detailId}
                      aria-label={t(
                        ($) => (open ? $.calendar.closeRecord : $.calendar.openRecord),
                        {
                          name: item.name,
                        },
                      )}
                      onPointerEnter={() => prefetch(item.id)}
                      onPointerLeave={() => window.clearTimeout(prefetchTimer.current)}
                      onFocus={() => prefetch(item.id)}
                      onBlur={() => window.clearTimeout(prefetchTimer.current)}
                      onClick={() => {
                        window.clearTimeout(prefetchTimer.current)
                        onExpandedChange(open ? undefined : { id: item.id, key: viewKey, revision })
                      }}
                    >
                      <span className={styles.recordMain}>
                        <span className={styles.recordTitleRow}>
                          <strong className={styles.recordName}>{item.name}</strong>
                          <span className={styles.statusBadge} data-status={item.status}>
                            {t(($) => $.statuses[item.status])}
                          </span>
                          {item.quickLogged && (
                            <span className={styles.quickLogBadge}>
                              {t(($) => $.quickLog.badge)}
                            </span>
                          )}
                        </span>
                        <span className={styles.recordMeta}>
                          {item.quickLogged ? (
                            <span>{t(($) => $.quickLog.metaLabel)}</span>
                          ) : (
                            <>
                              <span>
                                <time dateTime={item.startedAt}>
                                  {formatDate(item.startedAt, getLocale(), {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </time>
                                {item.endedAt && (
                                  <>
                                    {' – '}
                                    <time dateTime={item.endedAt}>
                                      {formatDate(
                                        item.endedAt,
                                        getLocale(),
                                        sameLocalDay(item.startedAt, item.endedAt)
                                          ? { hour: '2-digit', minute: '2-digit' }
                                          : {
                                              month: 'numeric',
                                              day: 'numeric',
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            },
                                      )}
                                    </time>
                                  </>
                                )}
                              </span>
                              {item.endedAt && (
                                <span>{formatDuration(elapsed(item.startedAt, item.endedAt))}</span>
                              )}
                            </>
                          )}
                        </span>
                      </span>
                      <span className={styles.score}>
                        <span className={styles.scoreHeadline}>
                          <strong className={styles.scoreCompleted}>{item.completedSets}</strong>
                          <span className={styles.scoreTotal}>/ {item.totalSets}</span>
                          <span className={styles.scoreUnit}>{t(($) => $.setsUnit)}</span>
                        </span>
                        <progress
                          className={styles.scoreMeter}
                          value={item.completedSets}
                          max={Math.max(1, item.totalSets)}
                          aria-hidden="true"
                        />
                      </span>
                      <HistoryIcon kind="expand" />
                    </button>
                    <div className={styles.recordActions}>
                      <Tooltip content={t(($) => $.changeDate.action)}>
                        <Button
                          type="button"
                          variant="secondary"
                          shape="circle"
                          size="sm"
                          className={styles.detailLink}
                          motion="rise"
                          aria-label={t(($) => $.changeDate.actionForWorkout, { name: item.name })}
                          aria-haspopup="dialog"
                          disabled={deleting || dateOpen || !!removingId}
                          onClick={() => {
                            setDateTarget({
                              id: item.id,
                              name: item.name,
                              status: item.status,
                              startedAt: item.startedAt,
                              quickLogged: item.quickLogged,
                              version: session?.version,
                            })
                            setDateOpen(true)
                          }}
                        >
                          <HistoryIcon kind="date" />
                        </Button>
                      </Tooltip>
                      {item.status === 'COMPLETED' || item.status === 'ENDED_EARLY' ? (
                        <EditActionMenu
                          variant="icon"
                          buttonVariant="secondary"
                          size="sm"
                          className={styles.detailLink}
                          targetType="WORKOUT_RECORD"
                          targetId={item.id}
                          targetName={item.name}
                          tooltip={t(($) => $.correction.enter)}
                          ariaLabel={t(($) => $.correction.editHistoryLabel, {
                            name: item.name,
                          })}
                          onManualEdit={() => void navigate(recordUrl + '&edit=1')}
                          disabled={deleting || !!removingId}
                        />
                      ) : (
                        <AiEditButton
                          variant="icon"
                          targetType="WORKOUT_RECORD"
                          targetId={item.id}
                          targetName={item.name}
                          disabled={deleting || !!removingId}
                          className={styles.detailLink}
                        />
                      )}
                      <Tooltip content={t(($) => $.historyDetail)}>
                        <ButtonLink
                          variant="secondary"
                          shape="circle"
                          size="sm"
                          className={styles.detailLink}
                          motion="rise"
                          to={recordUrl}
                          aria-label={t(($) => $.calendar.openDetail, { name: item.name })}
                        >
                          <ArrowIcon direction="up-right" className={styles.actionIcon} />
                        </ButtonLink>
                      </Tooltip>
                      <Tooltip content={t(($) => $.deleteHistoryLabel, { name: item.name })}>
                        <Button
                          shape="circle"
                          size="sm"
                          className={styles.deleteButton}
                          motion="rise"
                          aria-label={t(($) => $.deleteHistoryLabel, { name: item.name })}
                          aria-haspopup="dialog"
                          disabled={deleting || !!removingId}
                          onClick={() => {
                            setTarget(item)
                            setDeleting(true)
                          }}
                        >
                          <HistoryIcon kind="delete" />
                        </Button>
                      </Tooltip>
                    </div>
                  </div>
                  <div
                    id={detailId}
                    className={styles.recordBody}
                    data-open={open || undefined}
                    inert={!open}
                  >
                    <div className={styles.recordBodyInner}>
                      <LoadingRegion
                        pending={open && !detail.loaded}
                        label={t(($) => $.loadingWorkout)}
                        fallback={<HistoryDetailSkeleton />}
                      >
                        {session && <RecordDetail session={session} open={open} />}
                      </LoadingRegion>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
        {data && data.totalPages > 1 && (
          <Pagination
            className={styles.pagination}
            page={page}
            totalPages={data.totalPages}
            disabled={deleting || pending}
            onPageChange={changePage}
            label={t(($) => $.history)}
          />
        )}
      </LoadingRegion>
      <HistoryDeleteDialog
        target={target}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={(id) => {
          focusAfterDelete.current = true
          setDeleting(false)
          onExpandedChange(undefined)
          setRemoving({ id, revision })
        }}
      />
      <WorkoutDateDialog
        key={`${dateOpen}-${dateTarget?.id ?? 'none'}-${dateTarget?.startedAt ?? ''}`}
        target={dateTarget}
        open={dateOpen}
        onClose={() => setDateOpen(false)}
        onUpdated={(_updated, newDate) => {
          setDateOpen(false)
          onExpandedChange(undefined)
          onDateMoved(newDate)
        }}
      />
    </section>
  )
}

function RecordDetail({ session, open }: { session: Session; open: boolean }) {
  const { t } = useTranslation('training')
  const formatDuration = useFormatDuration()
  const [notesOpen, setNotesOpen] = useState(false)
  const notesRef = useRef<HTMLParagraphElement>(null)
  const summary = sessionSummary(session)
  const notes = session.notes.trim()
  const longNotes = notes.length > 120 || notes.split('\n').length > 3
  useLayoutEffect(() => {
    const node = notesRef.current
    if (!node || !longNotes) return
    const syncHeight = () => {
      node.style.setProperty('--notes-expanded-height', `${node.scrollHeight}px`)
    }
    syncHeight()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(syncHeight)
    observer.observe(node)
    return () => observer.disconnect()
  }, [longNotes, notes, notesOpen, open])
  const locale = getLocale()
  const contextExercises = useMemo<ContextExercise[]>(
    () =>
      session.exercises.map((exercise) => ({
        id: exercise.exerciseId,
        name: exerciseName(exercise, locale),
        snapshot: exercise.snapshot,
      })),
    [session.exercises, locale],
  )
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const reportEligible =
    !session.quickLogged &&
    (session.status === 'COMPLETED' || session.status === 'ENDED_EARLY') &&
    session.exercises.some((exercise) => exercise.sets.some((set) => set.status === 'COMPLETED'))
  const aiReport = useWorkoutAiReport({
    workoutId: session.id,
    cacheKey: session.id,
    enabled: open && reportEligible,
  })
  const rest = summary.averageRest
  const facts: [string | undefined, string][] = session.quickLogged
    ? [[t(($) => $.quickLog.modeFactLabel), t(($) => $.quickLog.badge)]]
    : [[t(($) => $.calendar.totalDuration), formatDuration(summary.total)]]
  if (!session.quickLogged && summary.active !== summary.total)
    facts.push([t(($) => $.calendar.activeDuration), formatDuration(summary.active)])
  if (rest !== undefined)
    facts.push([
      t(($) => $.calendar.averageRest),
      rest >= 60
        ? t(($) => $.reading.restMinutes, { minutes: Math.floor(rest / 60), seconds: rest % 60 })
        : t(($) => $.reading.restSeconds, { seconds: rest }),
    ])
  facts.push([undefined, t(($) => $.calendar.exerciseCount, { count: session.exercises.length })])
  return (
    <div className={styles.detail}>
      <ul className={styles.detailFacts}>
        {facts.map(([label, value]) => (
          <li key={(label ?? 'count') + ':' + value}>
            {label && <span>{label}</span>}
            <strong>{value}</strong>
          </li>
        ))}
      </ul>
      {reportEligible && (
        <WorkoutAiReportCard
          status={aiReport.status}
          report={aiReport.report}
          loaded={aiReport.loaded}
          starting={aiReport.starting}
          fastAiEnabled={aiReport.fastAiEnabled}
          contextExercises={contextExercises}
          onGenerate={() => void aiReport.generate()}
        />
      )}
      {notes && (
        <section className={styles.notes}>
          <h4>{t(($) => $.calendar.notes)}</h4>
          <p
            ref={notesRef}
            data-clamped={(longNotes && !notesOpen) || undefined}
            data-expanded={(longNotes && notesOpen) || undefined}
          >
            <GlossaryText text={notes} exercises contextExercises={contextExercises} />
          </p>
          {longNotes && (
            <TextButton aria-expanded={notesOpen} onClick={() => setNotesOpen((value) => !value)}>
              {notesOpen ? t(($) => $.calendar.showLess) : t(($) => $.calendar.showMore)}
            </TextButton>
          )}
        </section>
      )}
      <ol className={styles.exercises}>
        {session.exercises.map((exercise, index) => {
          const progress = exerciseProgress(exercise)
          const volume = exerciseVolume(exercise)
          const locale = getLocale()
          const fields = valueFields(exercise.recordType)
          const valueLabels = {
            reps: t(($) => $.reps),
            weight:
              exercise.recordType === 'ASSISTED_REPS' ? t(($) => $.assistance) : t(($) => $.weight),
            durationSeconds: t(($) => $.duration),
            distanceMeters: t(($) => $.distance),
          }
          const valueUnits = {
            reps: t(($) => $.times),
            weight: t(($) => $.kg),
            durationSeconds: t(($) => $.seconds),
            distanceMeters: t(($) => $.meters),
          }
          const exerciseHasRpe = exercise.sets.some((set) => set.rpe != null)
          const exerciseHasTextStatus = exercise.sets.some((set) => set.status !== 'COMPLETED')
          return (
            <li key={exercise.id}>
              <div className={styles.exerciseHeading}>
                <div className={styles.exerciseTitle}>
                  <span className={styles.exerciseIndex} aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h4>
                    <ExerciseTerm exerciseId={exercise.exerciseId} snapshot={exercise.snapshot}>
                      {exerciseName(exercise, locale)}
                    </ExerciseTerm>
                  </h4>
                </div>
                <span className={styles.exerciseMeta}>
                  <span>{t(($) => $.calendar.exerciseSets, progress)}</span>
                  {volume !== undefined && (
                    <span>{t(($) => $.calendar.volume, { value: number.format(volume) })}</span>
                  )}
                </span>
              </div>
              <div
                className={styles.setsHeader}
                data-has-rpe={exerciseHasRpe || undefined}
                data-text-status={exerciseHasTextStatus || undefined}
                aria-hidden={exerciseHasRpe ? undefined : true}
              >
                <span>{t(($) => $.reading.setColumn)}</span>
                <div className={styles.logFields} data-single={fields.length === 1 || undefined}>
                  {fields.map((field) => (
                    <span key={field}>
                      {valueLabels[field]}{' '}
                      <span className={styles.columnUnit}>{valueUnits[field]}</span>
                    </span>
                  ))}
                </div>
                {exerciseHasRpe && (
                  <span className={styles.rpeHeader}>
                    <GlossaryTerm term="rpe">{t(($) => $.rpeLabel)}</GlossaryTerm>
                  </span>
                )}
                <span>{t(($) => $.calendar.statusColumn)}</span>
              </div>
              <ol className={styles.sets}>
                {exercise.sets.map((set) => {
                  const setType: SetType = set.setType ?? 'NORMAL'
                  return (
                    <li
                      key={set.id}
                      className={styles.setRow}
                      data-status={set.status}
                      data-set-type={setType}
                      data-has-rpe={exerciseHasRpe || undefined}
                      data-text-status={exerciseHasTextStatus || undefined}
                    >
                      <span className={styles.setTypeStatic} data-set-type={setType}>
                        <span className={styles.setIndex} aria-hidden="true">
                          #{set.position + 1}
                        </span>
                        <span className={styles.srOnly}>
                          {t(($) => $.set, { number: set.position + 1 })}
                        </span>
                        {setType !== 'NORMAL' && (
                          <span className={styles.setTypeBadge} data-set-type={setType}>
                            <span className={styles.setTypeFull}>
                              {t(($) => $.setTypes[setType])}
                            </span>
                            <span className={styles.setTypeShort}>
                              {t(($) => $.setTypesShort[setType])}
                            </span>
                          </span>
                        )}
                      </span>
                      <div
                        className={styles.logFields}
                        data-single={fields.length === 1 || undefined}
                      >
                        {fields.map((field) => (
                          <div
                            key={field}
                            className={styles.readValue}
                            role="group"
                            aria-label={`${valueLabels[field]} ${valueUnits[field]}`}
                          >
                            <strong>{set.actual[field] ?? '—'}</strong>
                            <span>
                              {t(($) => $.target)} {set.target[field] ?? '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                      {exerciseHasRpe && (
                        <span className={styles.rpeCell} data-empty={set.rpe == null || undefined}>
                          {set.rpe != null
                            ? Number.isInteger(set.rpe)
                              ? String(set.rpe)
                              : set.rpe.toFixed(1)
                            : '—'}
                        </span>
                      )}
                      <div className={styles.rowStatus}>
                        {set.status === 'COMPLETED' ? (
                          <>
                            <span className={styles.doneMark} aria-hidden="true">
                              <HistoryIcon kind="check" />
                            </span>
                            <span className={styles.srOnly}>
                              {t(($) => $.setStatuses[set.status])}
                            </span>
                          </>
                        ) : (
                          <span className={styles.rowState} data-state={set.status}>
                            {t(($) => $.setStatuses[set.status])}
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** 数值变化时旧值上移退出、新值自下接入；首次渲染或减少动态时直接呈现。 */
function RollingFigure({
  value,
  render,
}: {
  value: number | string
  render?: (val: number | string) => ReactNode
}) {
  const [state, setState] = useState<{
    value: number | string
    previous?: number | string
    turn: number
  }>({ value, turn: 0 })
  if (state.value !== value) {
    setState({
      value,
      previous: reducedMotion() ? undefined : state.value,
      turn: reducedMotion() ? 0 : state.turn + 1,
    })
  }
  const turn = state.turn
  return (
    <span className={styles.figure}>
      {state.previous !== undefined && (
        <span
          key={'out' + turn}
          className={styles.figureOut}
          aria-hidden="true"
          onAnimationEnd={() =>
            setState((current) =>
              current.turn === turn ? { ...current, previous: undefined } : current,
            )
          }
        >
          {render ? render(state.previous) : state.previous}
        </span>
      )}
      <span key={'in' + turn} className={turn ? styles.figureIn : undefined}>
        {render ? render(state.value) : state.value}
      </span>
    </span>
  )
}

function HistoryDeleteDialog({
  target,
  open,
  onClose,
  onDeleted,
}: {
  target?: Entry
  open: boolean
  onClose: () => void
  onDeleted: (id: string) => void
}) {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const attempt = useRef<{ id: string; stamp: Stamp }>(undefined)
  const { busy, run } = useTrainingMutation()
  useEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = overflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  function remove() {
    if (!target || !open || busy) return
    void run(
      async (signal) => {
        if (attempt.current?.id !== target.id) {
          const latest = await requestJson<Session>(workoutPath(target.id), { signal })
          attempt.current = {
            id: target.id,
            stamp: stamp(latest.version, Date.parse(latest.serverNow)),
          }
        }
        return write<void>(workoutPath(target.id), 'DELETE', attempt.current.stamp, signal)
      },
      () => {
        attempt.current = undefined
        toast.show({
          id: 'training-history-deleted',
          tone: 'success',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.deletedHistory, { name: target.name })}
            </LocalizedText>
          ),
        })
        onDeleted(target.id)
      },
      (error) => {
        if (error instanceof ApiError && error.status === 409) attempt.current = undefined
      },
    )
  }

  return (
    <dialog
      ref={dialog}
      className={styles.deleteDialog}
      aria-labelledby="history-delete-title"
      aria-describedby="history-delete-description history-delete-name"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id="history-delete-title">{t(($) => $.deleteHistoryTitle)}</h2>
      <p id="history-delete-name" className={styles.deleteName}>
        {target?.name}
      </p>
      <p id="history-delete-description">{t(($) => $.deleteHistoryDescription)}</p>
      <div className={styles.dialogActions}>
        <Button variant="secondary" motion="rise" autoFocus disabled={busy} onClick={onClose}>
          {common(($) => $.picker.cancel)}
        </Button>
        <LoadingButton
          type="button"
          variant="danger"
          busy={busy}
          busyLabel={t(($) => $.deletingHistory)}
          onClick={remove}
        >
          {t(($) => $.delete)}
        </LoadingButton>
      </div>
    </dialog>
  )
}

function HistoryIcon({
  kind,
}: {
  kind: 'previous' | 'next' | 'expand' | 'delete' | 'check' | 'date'
}) {
  if (kind === 'previous' || kind === 'next') {
    return (
      <ArrowIcon
        direction={kind === 'previous' ? 'left' : 'right'}
        className={styles.icon}
        strokeWidth="2.1"
      />
    )
  }
  if (kind === 'delete') {
    return (
      <TrashIcon
        className={styles.actionIcon}
        lidClassName={styles.binLid}
        accentClassName={styles.iconAccent}
      />
    )
  }
  if (kind === 'date') {
    return (
      <svg
        className={styles.actionIcon}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
        <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
      </svg>
    )
  }
  return (
    <svg
      className={kind === 'check' ? styles.doneIcon : styles.chevron}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={kind === 'check' ? 'm5 12.5 4.5 4.5L19 7.5' : 'm7 9.5 5 5 5-5'} />
    </svg>
  )
}

function CalendarSkeleton({ cells }: { cells: ReturnType<typeof monthCells> }) {
  return (
    <>
      <div className={`${styles.monthStats} ${styles.statsSkeleton}`} aria-hidden="true">
        {statuses.map((status) => (
          <div key={status}>
            <Skeleton />
            <Skeleton />
          </div>
        ))}
      </div>
      <div className={styles.distribution} aria-hidden="true">
        <div className={styles.distributionBar} />
        <div className={`${styles.legend} ${styles.legendSkeleton}`}>
          {statuses.map((status) => (
            <span key={status}>
              <Skeleton shape="circle" />
              <Skeleton />
            </span>
          ))}
        </div>
      </div>
      <table className={`${styles.calendar} ${styles.calendarSkeleton}`} aria-hidden="true">
        <thead>
          <tr>
            {Array.from({ length: 7 }, (_, column) => (
              <th key={column}>
                <Skeleton />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <tr key={week}>
              {cells.slice(week * 7, week * 7 + 7).map((day, column) => (
                <td key={day ?? column}>
                  {day && (
                    <div className={`${styles.day} ${styles.dateSkeleton}`}>
                      <Skeleton shape="circle" />
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function DayStatsSkeleton() {
  return (
    <div className={`${styles.dayStats} ${styles.statsSkeleton}`} aria-hidden="true">
      {statuses.map((status) => (
        <div key={status}>
          <Skeleton />
          <Skeleton />
        </div>
      ))}
    </div>
  )
}

function HistoryListSkeleton() {
  const reveal = useReveal<HTMLOListElement>()
  return (
    <ol ref={reveal} className={`${styles.records} ${styles.recordsSkeleton}`} aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <li key={row} className={styles.record}>
          <div className={styles.recordHeader}>
            <div className={styles.recordTrigger}>
              <span className={styles.recordMain}>
                <span className={styles.recordTitleRow}>
                  <Skeleton />
                  <Skeleton />
                </span>
                <span className={styles.recordMeta}>
                  <Skeleton />
                  <Skeleton />
                </span>
              </span>
              <span className={styles.score}>
                <Skeleton />
                <Skeleton />
              </span>
              <span className={styles.chevron}>
                <Skeleton shape="circle" />
              </span>
            </div>
            <div className={styles.recordActions}>
              <Skeleton shape="circle" />
              <Skeleton shape="circle" />
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function muscleDisplayName(muscle: string, t: ReturnType<typeof useTranslation<'training'>>['t']) {
  switch (muscle) {
    case 'CHEST':
      return t(($) => $.muscles.CHEST)
    case 'BACK':
      return t(($) => $.muscles.BACK)
    case 'SHOULDERS':
      return t(($) => $.muscles.SHOULDERS)
    case 'BICEPS':
      return t(($) => $.muscles.BICEPS)
    case 'TRICEPS':
      return t(($) => $.muscles.TRICEPS)
    case 'FOREARMS':
      return t(($) => $.muscles.FOREARMS)
    case 'GLUTES':
      return t(($) => $.muscles.GLUTES)
    case 'QUADRICEPS':
      return t(($) => $.muscles.QUADRICEPS)
    case 'HAMSTRINGS':
      return t(($) => $.muscles.HAMSTRINGS)
    case 'CALVES':
      return t(($) => $.muscles.CALVES)
    case 'CORE':
      return t(($) => $.muscles.CORE)
    case 'ADDUCTORS':
      return t(($) => $.muscles.ADDUCTORS)
    case 'ABDUCTORS':
      return t(($) => $.muscles.ABDUCTORS)
    case 'FULL_BODY':
      return t(($) => $.muscles.FULL_BODY)
    case 'NECK':
      return t(($) => $.muscles.NECK)
    default:
      return muscle
  }
}

function MuscleStatsSkeleton() {
  return (
    <div className={styles.muscleSkeleton} aria-hidden="true">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className={styles.muscleSkeletonRow}>
          <Skeleton />
          <Skeleton />
        </div>
      ))}
    </div>
  )
}

function HistoryDetailSkeleton() {
  return (
    <div className={`${styles.detail} ${styles.detailSkeleton}`} aria-hidden="true">
      <div className={styles.exercises}>
        <div className={styles.exerciseHeading}>
          <h4>
            <Skeleton />
          </h4>
        </div>
        <ol className={styles.sets}>
          {[0, 1].map((row) => (
            <li key={row} className={styles.setRow}>
              <Skeleton />
              <div className={styles.logFields}>
                <Skeleton />
                <Skeleton />
              </div>
              <Skeleton />
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
