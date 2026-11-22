import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'
import { useJio } from '@/shared/jio/context'
import { Shell } from '@/shared/layout/Shell'
import type { Daily, Meal, NutritionProfile, Template } from '@/shared/nutrition/api'
import {
  announceNutritionUpdated,
  createMeal,
  currentTimeZone,
  deleteMeal,
  deleteTemplate,
  fetchDaily,
  fetchProfile,
  fetchTemplates,
  localDateString,
  logTemplate,
  parseMeal,
  saveProfile,
  shiftDate,
  updateMeal,
} from '@/shared/nutrition/api'
import { CalorieRing } from '@/shared/nutrition/CalorieRing'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DatePicker } from '@/shared/ui/DatePicker'
import { EditIconButton } from '@/shared/ui/EditIconButton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { ServiceIconButton } from '@/shared/ui/ServiceList'
import { Skeleton } from '@/shared/ui/Skeleton'
import { Switch } from '@/shared/ui/Switch'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { emptyDraft, draftInput, mealDraft, parsedDraft, type MealDraft } from './draft'
import { MealComposer } from './MealComposer'
import { MealConfirmCard } from './MealConfirmCard'
import styles from './NutritionPage.module.css'

type ProfileForm = {
  goal: NutritionProfile['goal']
  calories: string
  protein: string
  carbs: string
  fat: string
  bonus: boolean
  version: number
}

const GOALS: NutritionProfile['goal'][] = ['CUT', 'MAINTAIN', 'BULK']

function validDateParam(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day, 12)
  return parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
    ? value
    : null
}

function timeLabel(value: string) {
  return new Intl.DateTimeFormat(getLocale(), { hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  )
}

export function NutritionPage() {
  const { t } = useTranslation('nutrition')
  const jio = useJio()
  const toast = useToast()
  const timeZone = currentTimeZone()
  const [searchParams, setSearchParams] = useSearchParams()
  const today = localDateString()
  const date = validDateParam(searchParams.get('date')) ?? today
  const [daily, setDaily] = useState<Daily>()
  const [profile, setProfile] = useState<NutritionProfile>()
  const [templates, setTemplates] = useState<Template[]>([])
  const [revision, setRevision] = useState(0)
  const [dailyError, setDailyError] = useState<ErrorDescription>()
  const [profileLoadError, setProfileLoadError] = useState<ErrorDescription>()
  const [templatesError, setTemplatesError] = useState<ErrorDescription>()
  const [actionError, setActionError] = useState<ErrorDescription>()
  const [draft, setDraft] = useState<MealDraft>()
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [loggingTemplateId, setLoggingTemplateId] = useState<string | null>(null)
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Meal>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [templateDelete, setTemplateDelete] = useState<Template>()
  const [templateDeleteOpen, setTemplateDeleteOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileForm, setProfileForm] = useState<ProfileForm>()
  const [profileSaving, setProfileSaving] = useState(false)
  const [applyingDefault, setApplyingDefault] = useState(false)
  const [profileError, setProfileError] = useState<string>()
  const profileDialog = useRef<HTMLDialogElement>(null)
  const parseController = useRef<AbortController | null>(null)
  const captureSection = useRef<HTMLDivElement>(null)
  const templatesSection = useRef<HTMLElement>(null)
  const profileTitleId = useId()
  const profileDescId = useId()
  const bonusSwitchId = useId()
  const bonusDescId = useId()
  const headingReveal = useReveal<HTMLElement>()
  const summaryReveal = useReveal<HTMLElement>()
  const confirmReveal = useReveal<HTMLDivElement>()
  const timelineReveal = useReveal<HTMLElement>()
  const favoritesReveal = useReveal<HTMLElement>()

  function setDate(next: string | ((current: string) => string)) {
    setSearchParams((prev) => {
      const current = validDateParam(prev.get('date')) ?? localDateString()
      const resolved = typeof next === 'function' ? next(current) : next
      const updated = new URLSearchParams(prev)
      if (resolved === localDateString()) updated.delete('date')
      else updated.set('date', resolved)
      return updated
    })
  }

  useErrorNotification('nutrition:daily', dailyError)
  useErrorNotification('nutrition:profile', profileLoadError)
  useErrorNotification('nutrition:templates', templatesError)
  useErrorNotification('nutrition:action', actionError, 'save')

  useEffect(() => {
    const controller = new AbortController()
    fetchDaily(date, timeZone, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setDaily(value)
        setDailyError(undefined)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDailyError(describeError(error))
      })
    return () => controller.abort()
  }, [date, timeZone, revision])

  useEffect(() => {
    const controller = new AbortController()
    fetchProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setProfile(value)
        setProfileLoadError(undefined)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setProfileLoadError(describeError(error))
      })
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    const controller = new AbortController()
    fetchTemplates(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setTemplates(value)
        setTemplatesError(undefined)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setTemplatesError(describeError(error))
      })
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    const onUpdated = () => setRevision((value) => value + 1)
    window.addEventListener('ji:nutrition-updated', onUpdated)
    window.addEventListener('ji:workout-updated', onUpdated)
    return () => {
      window.removeEventListener('ji:nutrition-updated', onUpdated)
      window.removeEventListener('ji:workout-updated', onUpdated)
    }
  }, [])

  useEffect(() => () => parseController.current?.abort(), [])

  useEffect(() => {
    const dialog = profileDialog.current
    if (!dialog || !profileOpen) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [profileOpen])

  function refresh() {
    announceNutritionUpdated()
  }

  function focusCapture(next: MealDraft) {
    setDraft(next)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => {
      captureSection.current?.scrollIntoView({
        behavior: reduced ? 'instant' : 'smooth',
        block: 'nearest',
      })
    })
  }

  function updateDraft(next: MealDraft) {
    setDraft({ ...next, operationId: undefined, occurredAt: undefined })
  }

  async function parse(text: string, imageDataUrl?: string) {
    if (!jio.aiEnabled) {
      toast.show({
        id: 'nutrition-ai-unavailable',
        tone: 'warning',
        title: t(($) => $.composer.aiUnavailable),
      })
      return
    }
    parseController.current?.abort()
    const controller = new AbortController()
    parseController.current = controller
    setParsing(true)
    try {
      const parsed = await parseMeal({ text, imageDataUrl, date, timeZone }, controller.signal)
      if (controller.signal.aborted) return
      focusCapture({
        ...parsedDraft(parsed, date),
        source: imageDataUrl ? 'AI_IMAGE' : 'AI_TEXT',
        rawInputSnapshot: text.slice(0, 2000) || null,
      })
      setActionError(undefined)
    } catch (error: unknown) {
      if (!controller.signal.aborted) setActionError(describeError(error))
    } finally {
      if (parseController.current === controller) {
        parseController.current = null
        setParsing(false)
      }
    }
  }

  async function commitDraft() {
    if (!draft) return
    setSaving(true)
    const attempt = {
      ...draft,
      operationId: draft.operationId ?? crypto.randomUUID(),
      occurredAt: draft.occurredAt ?? new Date().toISOString(),
    }
    setDraft(attempt)
    try {
      const input = draftInput(attempt)
      if (draft.id) await updateMeal(draft.id, input)
      else await createMeal({ ...input, version: 0 })
      setDraft(undefined)
      setActionError(undefined)
      toast.show({ id: 'nutrition-saved', tone: 'success', title: t(($) => $.timeline.saved) })
      refresh()
    } catch (error: unknown) {
      if (
        error instanceof ApiError &&
        !error.outcomeUnknown &&
        error.status >= 400 &&
        error.status < 500
      ) {
        setDraft((current) =>
          current ? { ...current, operationId: undefined, occurredAt: undefined } : current,
        )
      }
      setActionError(describeError(error))
    } finally {
      setSaving(false)
    }
  }

  async function removeMeal() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteMeal(deleteTarget.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: deleteTarget.version,
      })
      toast.show({
        id: 'nutrition-deleted',
        tone: 'success',
        title: t(($) => $.timeline.deleted, { name: deleteTarget.title }),
      })
      setDeleteOpen(false)
      setDeleteTarget(undefined)
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setDeleting(false)
    }
  }

  async function logFavorite(template: Template) {
    if (loggingTemplateId) return
    setLoggingTemplateId(template.id)
    try {
      await logTemplate(template.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        mealDate: date,
        mealType: template.defaultMealType,
        eatenAt: new Date().toISOString(),
        saveAsTemplate: false,
      })
      toast.show({
        id: 'nutrition-template-logged',
        tone: 'success',
        title: t(($) => $.templates.logged, { name: template.name }),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setLoggingTemplateId(null)
    }
  }

  async function applyRecommendedProfile() {
    if (!profile || applyingDefault) return
    setApplyingDefault(true)
    try {
      const saved = await saveProfile({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        goal: profile.goal,
        targetCaloriesKcal: profile.recommendation.caloriesKcal,
        targetProteinG: profile.recommendation.proteinG,
        targetCarbsG: profile.recommendation.carbsG,
        targetFatG: profile.recommendation.fatG,
        trainingDayBonusEnabled: true,
        version: profile.version,
      })
      setProfile(saved)
      toast.show({
        id: 'nutrition-profile-saved',
        tone: 'success',
        title: t(($) => $.profile.saved),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setApplyingDefault(false)
    }
  }

  async function removeFavorite() {
    if (!templateDelete) return
    setDeleting(true)
    try {
      await deleteTemplate(templateDelete.id, {
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        version: templateDelete.version,
      })
      toast.show({
        id: 'nutrition-template-deleted',
        tone: 'success',
        title: t(($) => $.templates.deleted, { name: templateDelete.name }),
      })
      setTemplateDeleteOpen(false)
      setTemplateDelete(undefined)
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setDeleting(false)
    }
  }

  function openProfile() {
    if (!profile) return
    setProfileForm({
      goal: profile.goal,
      calories: String(profile.targetCaloriesKcal),
      protein: String(profile.targetProteinG),
      carbs: String(profile.targetCarbsG),
      fat: String(profile.targetFatG),
      bonus: profile.trainingDayBonusEnabled,
      version: profile.version,
    })
    setProfileError(undefined)
    setProfileOpen(true)
  }

  function useRecommendation() {
    if (!profile || !profileForm) return
    setProfileForm({
      ...profileForm,
      calories: String(profile.recommendation.caloriesKcal),
      protein: String(profile.recommendation.proteinG),
      carbs: String(profile.recommendation.carbsG),
      fat: String(profile.recommendation.fatG),
    })
  }

  async function commitProfile() {
    if (!profileForm) return
    const calories = Number(profileForm.calories)
    const protein = Number(profileForm.protein)
    const carbs = Number(profileForm.carbs)
    const fat = Number(profileForm.fat)
    if (
      !Number.isFinite(calories) ||
      calories < 800 ||
      calories > 10000 ||
      !Number.isFinite(protein) ||
      protein < 0 ||
      protein > 1000 ||
      !Number.isFinite(carbs) ||
      carbs < 0 ||
      carbs > 2000 ||
      !Number.isFinite(fat) ||
      fat < 0 ||
      fat > 1000
    ) {
      setProfileError(t(($) => $.profile.invalid))
      return
    }
    setProfileSaving(true)
    try {
      const saved = await saveProfile({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        goal: profileForm.goal,
        targetCaloriesKcal: Math.round(calories),
        targetProteinG: protein,
        targetCarbsG: carbs,
        targetFatG: fat,
        trainingDayBonusEnabled: profileForm.bonus,
        version: profileForm.version,
      })
      setProfile(saved)
      setProfileOpen(false)
      toast.show({
        id: 'nutrition-profile-saved',
        tone: 'success',
        title: t(($) => $.profile.saved),
      })
      refresh()
    } catch (error: unknown) {
      setActionError(describeError(error))
    } finally {
      setProfileSaving(false)
    }
  }

  const targets = daily?.effectiveTargets
  const consumed = daily?.consumed
  const meals = daily?.meals ?? []

  return (
    <Shell wide>
      <header ref={headingReveal} className={styles.heading}>
        <div>
          <h1>{t(($) => $.title)}</h1>
          <p className={styles.description}>{t(($) => $.description)}</p>
        </div>

        <div className={styles.headerTools}>
          <div className={styles.dateStepper}>
            <Button
              type="button"
              className={styles.iconButton}
              aria-label={t(($) => $.date.previous)}
              onClick={() => setDate((value) => shiftDate(value, -1))}
            >
              <ArrowIcon direction="left" />
            </Button>
            <div className={styles.datePickerWrap}>
              <DatePicker
                label={t(($) => $.date.label)}
                name="nutrition-date"
                value={date}
                max={today}
                onValueChange={(value) => {
                  if (value) setDate(value)
                }}
              />
            </div>
            <Button
              type="button"
              className={styles.iconButton}
              disabled={date >= today}
              aria-label={t(($) => $.date.next)}
              onClick={() => setDate((value) => shiftDate(value, 1))}
            >
              <ArrowIcon direction="right" />
            </Button>
            {date !== today && (
              <Button
                type="button"
                motion="rise"
                className={styles.raisedAction}
                onClick={() => setDate(today)}
              >
                {t(($) => $.date.today)}
              </Button>
            )}
          </div>
          <Button
            type="button"
            motion="rise"
            className={styles.raisedAction}
            disabled={!profile}
            onClick={openProfile}
          >
            {t(($) => $.profile.title)}
          </Button>
        </div>
      </header>

      <div className={styles.workspace}>
        <div className={styles.primaryColumn}>
          <section
            ref={summaryReveal}
            className={styles.summary}
            aria-labelledby="nutrition-summary-title"
            aria-busy={daily === undefined && !dailyError}
          >
            <div className={styles.sectionHeading}>
              <h2 id="nutrition-summary-title">{t(($) => $.summary.title)}</h2>
              {targets && daily && (
                <div className={styles.summaryTarget}>
                  <span className={styles.targetLabel}>{t(($) => $.summary.target)}</span>
                  <span className={styles.sportFigure}>{Math.round(targets.caloriesKcal)}</span>
                  <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                </div>
              )}
            </div>

            {targets && consumed && daily ? (
              <CalorieRing
                consumed={consumed}
                target={targets}
                bonus={daily.bonus}
                labels={{
                  kcal: t(($) => $.summary.kcal),
                  remaining: t(($) => $.summary.remaining),
                  over: t(($) => $.summary.over),
                  protein: t(($) => $.summary.protein),
                  carbs: t(($) => $.summary.carbs),
                  fat: t(($) => $.summary.fat),
                  bonus: t(($) => $.summary.bonus),
                }}
              />
            ) : dailyError ? null : (
              <div className={styles.summarySkeleton} aria-hidden="true">
                <Skeleton />
                <Skeleton />
              </div>
            )}

            {profile && profile.version === 0 && (
              <div className={styles.onboardingFooter}>
                <div className={styles.onboardingCopy}>
                  <h3>{t(($) => $.onboarding.title)}</h3>
                  <p className={styles.sectionNote}>
                    {t(($) => $.onboarding.note, {
                      calories: profile.recommendation.caloriesKcal,
                      protein: profile.recommendation.proteinG,
                      carbs: profile.recommendation.carbsG,
                      fat: profile.recommendation.fatG,
                    })}
                  </p>
                </div>
                <div className={styles.onboardingActions}>
                  <Button
                    type="button"
                    motion="rise"
                    className={styles.raisedAction}
                    disabled={applyingDefault}
                    onClick={openProfile}
                  >
                    {t(($) => $.onboarding.customize)}
                  </Button>
                  <LoadingButton
                    type="button"
                    busy={applyingDefault}
                    busyLabel={t(($) => $.onboarding.applying)}
                    disabled={applyingDefault}
                    onClick={() => void applyRecommendedProfile()}
                  >
                    <ArrowButtonContent direction="right" label={t(($) => $.onboarding.apply)} />
                  </LoadingButton>
                </div>
              </div>
            )}
          </section>

          <div
            ref={(node) => {
              captureSection.current = node
              return confirmReveal(node)
            }}
            className={styles.captureSlot}
          >
            {draft ? (
              <MealConfirmCard
                draft={draft}
                saving={saving}
                onChange={updateDraft}
                onSave={() => void commitDraft()}
                onCancel={() => setDraft(undefined)}
              />
            ) : (
              <MealComposer
                aiEnabled={jio.aiEnabled}
                busy={parsing}
                hasTemplates={templates.length > 0}
                onParse={(text, image) => void parse(text, image)}
                onManual={() => focusCapture(emptyDraft(date))}
                onOpenTemplates={() => {
                  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  templatesSection.current?.scrollIntoView({
                    behavior: reduced ? 'instant' : 'smooth',
                  })
                }}
              />
            )}
          </div>
        </div>

        <div className={styles.secondaryColumn}>
          <section
            ref={timelineReveal}
            className={styles.timeline}
            aria-labelledby="nutrition-timeline-title"
            aria-busy={daily === undefined && !dailyError}
          >
            <div className={styles.sectionHeading}>
              <h2 id="nutrition-timeline-title">{t(($) => $.timeline.title)}</h2>
              {meals.length > 0 && (
                <div className={styles.summaryTarget}>
                  <span className={styles.sportFigure}>{meals.length}</span>
                  <span className={styles.timelineUnit}>{t(($) => $.timeline.countUnit)}</span>
                </div>
              )}
            </div>

            {daily === undefined && !dailyError ? (
              <div className={styles.summarySkeleton} aria-hidden="true">
                <Skeleton />
                <Skeleton />
              </div>
            ) : meals.length === 0 ? (
              <div className={styles.timelineEmpty}>
                <p className={styles.emptyNote}>{t(($) => $.timeline.empty)}</p>
                <Button
                  type="button"
                  motion="drop"
                  className={styles.raisedAction}
                  onClick={() => focusCapture(emptyDraft(date))}
                >
                  <AddIcon />
                  {t(($) => $.composer.manual)}
                </Button>
              </div>
            ) : (
              <ul className={styles.mealList}>
                {meals.map((meal) => {
                  const expanded = expandedMealId === meal.id
                  const summaryBody = (
                    <>
                      <span className={styles.mealMeta}>
                        <span className={styles.mealTypePill}>
                          {t(($) => $.mealTypes[meal.mealType])}
                        </span>
                        <span>{timeLabel(meal.eatenAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t(($) => $.sources[meal.source])}</span>
                      </span>
                      <span className={styles.mealTitleLine}>
                        <strong className={styles.mealTitle}>{meal.title}</strong>
                        {meal.items.length > 0 && (
                          <svg
                            className={styles.chevron}
                            data-expanded={expanded ? 'true' : undefined}
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="m4 6 4 4 4-4"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </span>
                      <span className={styles.mealFacts}>
                        {t(($) => $.timeline.protein, { value: meal.totals.proteinG })} ·{' '}
                        {t(($) => $.timeline.carbs, { value: meal.totals.carbsG })} ·{' '}
                        {t(($) => $.timeline.fat, { value: meal.totals.fatG })} ·{' '}
                        {t(($) => $.oils[meal.oilLevel])}
                      </span>
                    </>
                  )
                  return (
                    <li key={meal.id} className={styles.mealRow}>
                      <div className={styles.mealHeader}>
                        {meal.items.length > 0 ? (
                          <button
                            type="button"
                            className={styles.mealToggle}
                            aria-expanded={expanded}
                            aria-label={t(($) => $.timeline.toggleItems, { name: meal.title })}
                            onClick={() => setExpandedMealId(expanded ? null : meal.id)}
                          >
                            {summaryBody}
                          </button>
                        ) : (
                          <div className={styles.mealMainStatic}>{summaryBody}</div>
                        )}
                        <div className={styles.mealSide}>
                          <div className={styles.mealKcal}>
                            <span className={styles.sportFigure}>
                              {Math.round(meal.totals.caloriesKcal)}
                            </span>
                            <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                          </div>
                          <div className={styles.mealActions}>
                            <EditIconButton
                              aria-label={t(($) => $.timeline.edit, { name: meal.title })}
                              onClick={() => focusCapture(mealDraft(meal))}
                            />
                            <ServiceIconButton
                              action="delete"
                              aria-label={t(($) => $.timeline.delete, { name: meal.title })}
                              onClick={() => {
                                setDeleteTarget(meal)
                                setDeleteOpen(true)
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      {expanded && meal.items.length > 0 && (
                        <ul
                          className={styles.mealItems}
                          aria-label={t(($) => $.timeline.itemsLabel, { name: meal.title })}
                        >
                          {meal.items.map((item, index) => (
                            <li key={item.id ?? index} className={styles.mealItemRow}>
                              <span className={styles.mealItemName}>
                                <strong>{item.name}</strong>
                                {item.portionLabel
                                  ? ` · ${item.portionLabel}`
                                  : item.estimatedGrams > 0
                                    ? ` · ${item.estimatedGrams}${t(($) => $.units.g)}`
                                    : ''}
                              </span>
                              <span className={styles.mealItemNumbers}>
                                <span className={styles.mealItemKcal}>
                                  {Math.round(item.caloriesKcal)}{' '}
                                  <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
                                </span>
                                <span>
                                  {t(($) => $.timeline.protein, { value: item.proteinG })}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section
            ref={(node) => {
              templatesSection.current = node
              return favoritesReveal(node)
            }}
            className={styles.favorites}
            aria-labelledby="nutrition-favorites-title"
          >
            <div className={styles.sectionHeading}>
              <h2 id="nutrition-favorites-title">{t(($) => $.templates.title)}</h2>
              {templates.length > 0 && (
                <span className={styles.templateCount}>
                  {t(($) => $.templates.capacity, { count: templates.length })}
                </span>
              )}
            </div>
            {templates.length === 0 ? (
              <p className={styles.emptyNote}>{t(($) => $.templates.empty)}</p>
            ) : (
              <ul className={styles.favoriteList}>
                {templates.map((template) => (
                  <li key={template.id} className={styles.favoriteRow}>
                    <div className={styles.favoriteCopy}>
                      <strong>{template.name}</strong>
                      <span className={styles.mealFacts}>
                        {Math.round(template.totals.caloriesKcal)} {t(($) => $.units.kcal)} ·{' '}
                        {t(($) => $.timeline.protein, { value: template.totals.proteinG })} ·{' '}
                        {t(($) => $.templates.uses, { count: template.useCount })}
                      </span>
                    </div>
                    <div className={styles.mealActions}>
                      <LoadingButton
                        type="button"
                        motion="drop"
                        className={styles.raisedAction}
                        busy={loggingTemplateId === template.id}
                        busyLabel={t(($) => $.templates.logging)}
                        disabled={loggingTemplateId !== null}
                        onClick={() => void logFavorite(template)}
                      >
                        <AddIcon />
                        {t(($) => $.templates.log)}
                      </LoadingButton>
                      <ServiceIconButton
                        action="delete"
                        aria-label={t(($) => $.templates.delete, { name: template.name })}
                        onClick={() => {
                          setTemplateDelete(template)
                          setTemplateDeleteOpen(true)
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title={t(($) => $.timeline.deleteTitle)}
        description={t(($) => $.timeline.deleteDescription)}
        confirmLabel={t(($) => $.timeline.deleteAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        intent="danger"
        onConfirm={() => void removeMeal()}
        onCancel={() => {
          if (deleting) return
          setDeleteOpen(false)
          setDeleteTarget(undefined)
        }}
      />

      <ConfirmDialog
        open={templateDeleteOpen}
        title={t(($) => $.templates.deleteTitle)}
        description={t(($) => $.templates.deleteDescription)}
        confirmLabel={t(($) => $.timeline.deleteAction)}
        cancelLabel={t(($) => $.confirm.cancel)}
        intent="danger"
        onConfirm={() => void removeFavorite()}
        onCancel={() => {
          if (deleting) return
          setTemplateDeleteOpen(false)
          setTemplateDelete(undefined)
        }}
      />

      <dialog
        ref={profileDialog}
        className={styles.profileDialog}
        aria-labelledby={profileTitleId}
        aria-describedby={profileDescId}
        onCancel={(event) => {
          event.preventDefault()
          if (!profileSaving) setProfileOpen(false)
        }}
      >
        {profileForm && (
          <>
            <div className={styles.dialogHeading}>
              <div>
                <h2 id={profileTitleId}>{t(($) => $.profile.title)}</h2>
                <p id={profileDescId}>{t(($) => $.profile.description)}</p>
              </div>
              <Button
                type="button"
                className={styles.iconButton}
                disabled={profileSaving}
                aria-label={t(($) => $.profile.close)}
                onClick={() => setProfileOpen(false)}
              >
                <CloseIcon />
              </Button>
            </div>
            <div className={styles.dialogBody}>
              <div className={styles.fieldGroup}>
                <span className={styles.groupLabel}>{t(($) => $.profile.goal)}</span>
                <div
                  className={styles.pillTrack}
                  role="group"
                  aria-label={t(($) => $.profile.goal)}
                >
                  {GOALS.map((goal) => (
                    <button
                      key={goal}
                      type="button"
                      className={styles.trackOption}
                      aria-pressed={profileForm.goal === goal}
                      disabled={profileSaving}
                      onClick={() => setProfileForm({ ...profileForm, goal })}
                    >
                      {t(($) => $.profile.goals[goal])}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.profileGrid}>
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.calories)}
                  unit={t(($) => $.units.kcal)}
                  min={800}
                  max={10000}
                  step={1}
                  disabled={profileSaving}
                  value={profileForm.calories}
                  onValueChange={(calories) => {
                    setProfileForm({ ...profileForm, calories })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.protein)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={1000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.protein}
                  onValueChange={(protein) => {
                    setProfileForm({ ...profileForm, protein })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.carbs)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={2000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.carbs}
                  onValueChange={(carbs) => {
                    setProfileForm({ ...profileForm, carbs })
                    if (profileError) setProfileError(undefined)
                  }}
                />
                <NumberField
                  picker={false}
                  label={t(($) => $.profile.fat)}
                  unit={t(($) => $.units.g)}
                  min={0}
                  max={1000}
                  step={0.1}
                  disabled={profileSaving}
                  value={profileForm.fat}
                  onValueChange={(fat) => {
                    setProfileForm({ ...profileForm, fat })
                    if (profileError) setProfileError(undefined)
                  }}
                />
              </div>

              <div className={styles.dialogSwitchRow}>
                <div className={styles.dialogSwitchCopy}>
                  <label htmlFor={bonusSwitchId}>{t(($) => $.profile.bonus)}</label>
                  <p id={bonusDescId} className={styles.sectionNote}>
                    {t(($) => $.profile.bonusHint)}
                  </p>
                </div>
                <Switch
                  id={bonusSwitchId}
                  aria-describedby={bonusDescId}
                  checked={profileForm.bonus}
                  disabled={profileSaving}
                  onCheckedChange={(checked) => setProfileForm({ ...profileForm, bonus: checked })}
                />
              </div>

              {profile?.recommendation && (
                <div className={styles.recommendation}>
                  <span>
                    {t(($) => $.profile.recommended, {
                      calories: profile.recommendation.caloriesKcal,
                      protein: profile.recommendation.proteinG,
                      carbs: profile.recommendation.carbsG,
                      fat: profile.recommendation.fatG,
                    })}
                  </span>
                  <Button
                    type="button"
                    motion="rise"
                    className={styles.raisedAction}
                    disabled={profileSaving}
                    onClick={useRecommendation}
                  >
                    {t(($) => $.profile.recommendation)}
                  </Button>
                </div>
              )}

              {profileError && (
                <p className={styles.composerError} role="alert">
                  {profileError}
                </p>
              )}
            </div>
            <div className={styles.dialogActions}>
              <Button
                type="button"
                motion="rise"
                className={styles.raisedAction}
                disabled={profileSaving}
                onClick={() => setProfileOpen(false)}
              >
                {t(($) => $.profile.close)}
              </Button>
              <LoadingButton
                type="button"
                busy={profileSaving}
                busyLabel={t(($) => $.profile.saving)}
                disabled={profileSaving}
                onClick={() => void commitProfile()}
              >
                <ArrowButtonContent direction="right" label={t(($) => $.profile.save)} />
              </LoadingButton>
            </div>
          </>
        )}
      </dialog>
    </Shell>
  )
}
