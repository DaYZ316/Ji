import { type MouseEvent, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import type { Credit } from '@/shared/exercises/api'
import { sourceLink } from '@/shared/exercises/api'
import { ExerciseCreditsDisclosure } from '@/shared/exercises/ExerciseCreditsDisclosure'
import { useTrainingResource } from './useTrainingResource'
import { usePlanWorkout } from './usePlanWorkout'
import { planPreviewLocation } from './planRoutes'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { useReadingNavigation } from './useReadingNavigation'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { type Plan, type PlanItem, planPath } from './api'
import { exerciseName } from './exerciseName'
import { RecordLabel, ValuesText } from './ValuesFields'
import styles from './PlanReadingPage.module.css'

export function PlanReadingPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Plan>(planPath(id))
  return (
    <Shell wide hideMobileNavigation>
      {resource.data ? (
        <PlanReading key={id} plan={resource.data} />
      ) : (
        <>
          <BackLink to={planPreviewLocation(id)} label={t(($) => $.back)} />
          {!resource.loaded && <ContentSkeleton label={t(($) => $.loadingPlan)} />}
        </>
      )}
    </Shell>
  )
}

function PlanReading({ plan }: { plan: Plan }) {
  const { t } = useTranslation('training')
  const workout = usePlanWorkout()
  const layoutReveal = useReveal<HTMLDivElement>()
  const { body, contents, track, thumb, rail, activeSection, selectSection } =
    useReadingNavigation(plan)
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const sidebar = useRef<HTMLElement>(null)
  const directoryToggle = useRef<HTMLButtonElement>(null)
  const returnDirectoryFocus = useRef(false)
  useEffect(() => {
    if (directoryOpen && document.activeElement === directoryToggle.current)
      contents.current
        ?.querySelector<HTMLAnchorElement>('[aria-current="location"]')
        ?.focus({ preventScroll: true })
    if (!directoryOpen && returnDirectoryFocus.current) {
      directoryToggle.current?.focus({ preventScroll: true })
      returnDirectoryFocus.current = false
    }
  }, [directoryOpen, contents])
  useEffect(() => {
    if (!directoryOpen) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !sidebar.current?.contains(event.target))
        setDirectoryOpen(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [directoryOpen])

  function selectReadingSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    event.preventDefault()
    setDirectoryOpen(true)
    selectSection(id)
  }

  const locale = getLocale()
  const exerciseCount = plan.exercises.length
  const startReason = exerciseCount ? workout.reason : t(($) => $.addExercisesFirst)
  const totalSets = plan.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)
  const restSeconds = plan.exercises
    .flatMap((exercise) => exercise.sets.map((set) => set.restSeconds ?? exercise.restSeconds))
    .slice(0, -1)
    .reduce((sum, seconds) => sum + seconds, 0)
  const readings = [
    {
      label: t(($) => $.summaryExercises),
      value: plan.exercises.length,
      unit: t(($) => $.itemsUnit),
    },
    { label: t(($) => $.summarySets), value: totalSets, unit: t(($) => $.setsUnit) },
  ]
  return (
    <>
      <PageHeader
        back={<BackLink to={planPreviewLocation(plan.id)} label={t(($) => $.back)} />}
        title={plan.name}
        description={t(($) => $.reading.description)}
        actions={
          <div className={styles.planActions}>
            <ButtonLink
              className={styles.editPlan}
              to={'/training/plans/' + encodeURIComponent(plan.id)}
              aria-disabled={workout.busy || undefined}
              onClick={(event) => {
                if (workout.busy) event.preventDefault()
              }}
            >
              {t(($) => $.edit)}
            </ButtonLink>
            {workout.activeWorkout ? (
              <ButtonLink motion="sweep" to={workoutRoute(workout.activeWorkout.id)}>
                <ArrowButtonContent direction="right" label={t(($) => $.continue)} />
              </ButtonLink>
            ) : (
              <LoadingButton
                type="button"
                busy={workout.busy}
                busyLabel={t(($) => $.startingWorkout)}
                disabled={!!startReason}
                aria-describedby={startReason ? 'plan-detail-start-reason' : undefined}
                onClick={() => workout.start({ id: plan.id, version: plan.version, exerciseCount })}
              >
                <ArrowButtonContent direction="right" label={t(($) => $.start)} />
              </LoadingButton>
            )}
            {startReason && !workout.activeWorkout && (
              <p id="plan-detail-start-reason" className={styles.startHint}>
                {startReason}
              </p>
            )}
          </div>
        }
      />
      <div ref={layoutReveal} className={styles.layout}>
        <aside
          ref={sidebar}
          className={styles.sidebar}
          data-open={directoryOpen}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setDirectoryOpen(true)
          }}
          onPointerLeave={(event) => {
            const focused = document.activeElement
            if (
              event.pointerType === 'mouse' &&
              !(
                focused instanceof HTMLElement &&
                event.currentTarget.contains(focused) &&
                focused.matches(':focus-visible')
              )
            )
              setDirectoryOpen(false)
          }}
          onFocus={(event) => {
            if (returnDirectoryFocus.current) return
            if (
              event.target instanceof HTMLElement &&
              event.target.matches(':focus-visible') &&
              !(
                event.relatedTarget instanceof Node &&
                event.currentTarget.contains(event.relatedTarget)
              )
            )
              setDirectoryOpen(true)
          }}
          onBlur={(event) => {
            if (!(
              event.relatedTarget instanceof Node &&
              event.currentTarget.contains(event.relatedTarget)
            ))
              setDirectoryOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !directoryOpen) return
            event.preventDefault()
            event.stopPropagation()
            returnDirectoryFocus.current = true
            setDirectoryOpen(false)
          }}
        >
          <Button
            ref={directoryToggle}
            className={styles.railToggle}
            aria-label={t(($) => $.reading.contents)}
            aria-expanded={directoryOpen}
            aria-hidden={directoryOpen}
            tabIndex={directoryOpen ? -1 : 0}
            aria-controls="plan-reading-contents-panel"
            onClick={() => setDirectoryOpen((open) => !open)}
          >
            <span ref={rail} className={styles.railNodes} aria-hidden="true">
              <span
                className={styles.railNode}
                data-reading-target="plan-reading-overview"
                data-active={activeSection === 'plan-reading-overview'}
              />
              {plan.exercises.map((exercise) => (
                <span
                  key={exercise.id}
                  className={styles.railNode}
                  data-reading-target={'plan-reading-' + exercise.id}
                  data-active={activeSection === 'plan-reading-' + exercise.id}
                />
              ))}
            </span>
          </Button>
          <nav
            ref={contents}
            id="plan-reading-contents-panel"
            className={styles.contents}
            aria-label={t(($) => $.reading.contents)}
            aria-hidden={!directoryOpen}
            inert={!directoryOpen}
          >
            <div ref={track} className={styles.contentsTrack}>
              <span ref={thumb} className={styles.contentsThumb} aria-hidden="true" />
              <a
                className={styles.overviewLink}
                href="#plan-reading-overview"
                onClick={(event) => selectReadingSection(event, 'plan-reading-overview')}
                aria-current={activeSection === 'plan-reading-overview' ? 'location' : undefined}
              >
                {t(($) => $.overview)}
              </a>
              {plan.exercises.length > 0 && (
                <ol>
                  {plan.exercises.map((exercise, index) => (
                    <li key={exercise.id}>
                      <a
                        href={'#plan-reading-' + exercise.id}
                        onClick={(event) =>
                          selectReadingSection(event, 'plan-reading-' + exercise.id)
                        }
                        aria-current={
                          activeSection === 'plan-reading-' + exercise.id ? 'location' : undefined
                        }
                      >
                        <span className={styles.index} aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span>{exerciseName(exercise, locale)}</span>
                        <span className={styles.count}>
                          {t(($) => $.setCount, { count: exercise.sets.length })}
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </nav>
        </aside>
        <div ref={body} className={styles.body}>
          <section
            className={styles.overview}
            id="plan-reading-overview"
            data-reading-section
            aria-labelledby="plan-reading-overview-title"
            tabIndex={-1}
          >
            <div className={styles.overviewHeading}>
              <h2 id="plan-reading-overview-title">{t(($) => $.overview)}</h2>
              <p className={styles.updated}>
                {t(($) => $.planUpdated)}{' '}
                <time dateTime={plan.updatedAt}>
                  {formatDate(plan.updatedAt, locale, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </time>
              </p>
            </div>
            <dl className={styles.readings}>
              {readings.map(({ label, value, unit }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <span className={styles.figure}>{formatNumber(value, locale)}</span>
                    <span className={styles.unit}>{unit}</span>
                  </dd>
                </div>
              ))}
              <div className={styles.restReading}>
                <dt>{t(($) => $.reading.totalRest)}</dt>
                <dd>
                  <span className={styles.restTotal}>
                    {restSeconds >= 60
                      ? t(($) => $.reading.restMinutes, {
                          minutes: Math.floor(restSeconds / 60),
                          seconds: restSeconds % 60,
                        })
                      : t(($) => $.reading.restSeconds, { seconds: restSeconds })}
                  </span>
                  <span className={styles.hint}>{t(($) => $.reading.restHint)}</span>
                </dd>
              </div>
            </dl>
            {plan.notes.trim() && (
              <section className={styles.planNotes} aria-labelledby="plan-reading-notes">
                <h3 id="plan-reading-notes">{t(($) => $.reading.planNotes)}</h3>
                <p>{plan.notes}</p>
              </section>
            )}
            {plan.exercises.length > 0 && (
              <p className={styles.snapshotHint}>{t(($) => $.reading.snapshotHint)}</p>
            )}
          </section>
          {plan.exercises.length ? (
            plan.exercises.map((exercise, index) => (
              <ReadingExercise key={exercise.id} exercise={exercise} index={index} />
            ))
          ) : (
            <section className={styles.empty} aria-labelledby="plan-reading-empty">
              <h2 id="plan-reading-empty">{t(($) => $.reading.empty)}</h2>
              <p>{t(($) => $.reading.emptyHint)}</p>
            </section>
          )}
        </div>
      </div>
    </>
  )
}

function ReadingExercise({ exercise, index }: { exercise: PlanItem; index: number }) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const name = exerciseName(exercise, locale)
  const snapshot = exercise.snapshot
  const sectionId = 'plan-reading-' + exercise.id
  const text = (field: 'instructions' | 'tips' | 'mistakes') => {
    const value =
      (snapshot.origin === 'SYSTEM'
        ? snapshot.translations?.[locale]?.[field]?.trim() ||
          snapshot.translations?.en?.[field]?.trim()
        : undefined) ||
      snapshot[field] ||
      ''
    return value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  }
  const instructions = text('instructions')
  const notes = [
    { key: 'tips', title: t(($) => $.reading.tips), lines: text('tips') },
    { key: 'mistakes', title: t(($) => $.reading.mistakes), lines: text('mistakes') },
  ].filter((note) => note.lines.length > 0)

  return (
    <article
      className={styles.exercise}
      id={sectionId}
      data-reading-section
      aria-labelledby={sectionId + '-title'}
      tabIndex={-1}
    >
      <header className={styles.exerciseHeading}>
        <span className={styles.exerciseIndex} aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <div>
          <h2 id={sectionId + '-title'}>{name}</h2>
          <p>
            <RecordLabel type={exercise.recordType} />
          </p>
        </div>
        <span className={styles.setCount}>
          {t(($) => $.setCount, { count: exercise.sets.length })}
        </span>
      </header>
      {exercise.notes.trim() && (
        <section className={styles.exerciseNotes} aria-labelledby={sectionId + '-notes'}>
          <h3 id={sectionId + '-notes'}>{t(($) => $.reading.exerciseNotes)}</h3>
          <p>{exercise.notes}</p>
        </section>
      )}
      <section className={styles.arrangement} aria-labelledby={sectionId + '-arrangement'}>
        <div className={styles.sectionHeading}>
          <h3 id={sectionId + '-arrangement'}>{t(($) => $.reading.arrangement)}</h3>
          <p>{t(($) => $.reading.defaultRest, { seconds: exercise.restSeconds })}</p>
        </div>
        <table
          className={styles.sets}
          aria-labelledby={sectionId + '-title ' + sectionId + '-arrangement'}
          aria-describedby={sectionId + '-targets-hint'}
        >
          <thead>
            <tr>
              <th scope="col">{t(($) => $.reading.setColumn)}</th>
              <th scope="col">
                {t(($) => $.target)}
                <span className={styles.targetFields}>
                  <RecordLabel type={exercise.recordType} />
                </span>
              </th>
              <th scope="col">{t(($) => $.reading.restColumn)}</th>
            </tr>
          </thead>
          <tbody>
            {exercise.sets.map((set, setIndex) => (
              <tr key={setIndex}>
                <th scope="row" aria-label={t(($) => $.set, { number: setIndex + 1 })}>
                  {String(setIndex + 1).padStart(2, '0')}
                </th>
                <td>
                  <ValuesText type={exercise.recordType} value={set.values} />
                </td>
                <td>
                  {t(($) => $.reading.restSeconds, {
                    seconds: set.restSeconds ?? exercise.restSeconds,
                  })}
                  {set.restSeconds !== null && (
                    <span className={styles.customRest}>{t(($) => $.reading.customRest)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.hint} id={sectionId + '-targets-hint'}>
          {t(($) => $.reading.targetsHint)}
        </p>
      </section>
      <section className={styles.tutorial} aria-labelledby={sectionId + '-teaching'}>
        <h3 id={sectionId + '-teaching'}>{t(($) => $.teaching)}</h3>
        <div className={styles.lesson} data-media={!!snapshot.media?.length}>
          {snapshot.media?.length ? (
            <div className={styles.media}>
              {snapshot.media.map((image, mediaIndex) => (
                <TeachingImage key={image.path} image={image} name={name} number={mediaIndex + 1} />
              ))}
            </div>
          ) : (
            <p className={styles.hint}>{t(($) => $.reading.noMedia)}</p>
          )}
          <div className={styles.instructions}>
            <h4>{t(($) => $.reading.instructions)}</h4>
            {instructions.length ? (
              <ol>
                {instructions.map((line, lineIndex) => (
                  <li key={lineIndex}>{line}</li>
                ))}
              </ol>
            ) : (
              <p className={styles.hint}>{t(($) => $.reading.noInstructions)}</p>
            )}
          </div>
        </div>
        {notes.length > 0 && (
          <div className={styles.teachingNotes}>
            {notes.map((note) => (
              <section key={note.key} aria-labelledby={sectionId + '-' + note.key}>
                <h4 id={sectionId + '-' + note.key}>{note.title}</h4>
                <ul>
                  {note.lines.map((line, lineIndex) => (
                    <li key={lineIndex}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
      <ReadingCredits exercise={exercise} />
    </article>
  )
}

function TeachingImage({
  image,
  name,
  number,
}: {
  image: { path: string; caption: string }
  name: string
  number: number
}) {
  const { t } = useTranslation('training')
  const [failedPath, setFailedPath] = useState<string>()
  const caption = image.caption.trim() || t(($) => $.reading.mediaLabel, { number })
  return (
    <figure>
      {failedPath === image.path ? (
        <p
          className={styles.mediaMissing}
          role="img"
          aria-label={t(($) => $.reading.imageAlt, { name, caption })}
        >
          {t(($) => $.reading.mediaUnavailable)}
        </p>
      ) : (
        <img
          src={image.path}
          alt={t(($) => $.reading.imageAlt, { name, caption })}
          width={640}
          height={480}
          loading="lazy"
          decoding="async"
          onError={() => setFailedPath(image.path)}
        />
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function ReadingCredits({ exercise }: { exercise: PlanItem }) {
  const { t } = useTranslation('training')
  const snapshot = exercise.snapshot
  const groups = new Map<string, Credit>()
  for (const credit of [
    snapshot.credit,
    snapshot.sourceCredit,
    ...(snapshot.media ?? []).map((image) => image.credit),
  ]) {
    if (
      credit &&
      [credit.sourceName, credit.author, credit.license, credit.changes].some((value) =>
        value.trim(),
      )
    )
      groups.set(JSON.stringify(credit), credit)
  }
  if (!groups.size) return null
  return (
    <ExerciseCreditsDisclosure className={styles.credits} title={t(($) => $.reading.credits)}>
      <div className={styles.creditList}>
        {[...groups].map(([key, credit]) => (
          <dl key={key}>
            {credit.sourceName && (
              <div>
                <dt>{t(($) => $.reading.source)}</dt>
                <dd>
                  <CreditLink value={credit.sourceName} url={credit.sourceUrl} />
                </dd>
              </div>
            )}
            {credit.author && (
              <div>
                <dt>{t(($) => $.reading.author)}</dt>
                <dd>{credit.author}</dd>
              </div>
            )}
            {credit.license && (
              <div>
                <dt>{t(($) => $.reading.license)}</dt>
                <dd>
                  <CreditLink value={credit.license} url={credit.licenseUrl} />
                </dd>
              </div>
            )}
            {credit.changes && (
              <div>
                <dt>{t(($) => $.reading.changes)}</dt>
                <dd>{credit.changes}</dd>
              </div>
            )}
          </dl>
        ))}
      </div>
    </ExerciseCreditsDisclosure>
  )
}

function CreditLink({ value, url }: { value: string; url: string }) {
  const href = sourceLink(url)
  return href ? (
    <a href={href} target="_blank" rel="noreferrer">
      {value}
    </a>
  ) : (
    value
  )
}
