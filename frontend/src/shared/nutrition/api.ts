import { requestJson } from '@/shared/api/client'
import { fetchQuery, invalidateTags, readQuery, writeQuery } from '@/shared/api/queryCache'

export type NutritionGoal = 'CUT' | 'MAINTAIN' | 'BULK'
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'POST_WORKOUT'
export type OilLevel = 'LIGHT' | 'NORMAL' | 'HEAVY'
export type MealEntrySource = 'MANUAL' | 'AI_TEXT' | 'AI_IMAGE' | 'TEMPLATE' | 'POST_WORKOUT_PRESET'
export type NutritionConfidence = 'LOW' | 'MEDIUM' | 'HIGH'
export type LoadLevel = 'NONE' | 'LIGHT' | 'MODERATE' | 'HIGH'

export type Targets = {
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type MealItem = {
  id?: string
  name: string
  estimatedGrams: number
  portionLabel: string | null
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  baseCaloriesKcal: number
  baseFatG: number
}

export type MealItemInput = {
  name: string
  estimatedGrams: number
  portionLabel: string | null
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  baseCaloriesKcal: number
  baseFatG: number
}

export type Meal = {
  id: string
  mealDate: string
  mealType: MealType
  title: string
  oilLevel: OilLevel
  source: MealEntrySource
  confidence: NutritionConfidence | null
  rawInputSnapshot: string | null
  workoutId: string | null
  templateId: string | null
  totals: Targets
  notes: string
  eatenAt: string
  version: number
  items: MealItem[]
}

export type TrainingBonus = {
  level: LoadLevel
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type Daily = {
  date: string
  timeZone: string
  baseTargets: Targets
  bonus: TrainingBonus
  effectiveTargets: Targets
  consumed: Targets
  remaining: Targets
  meals: Meal[]
  weightEntry: WeightEntry | null
  latestTrendWeightKg: number | null
  profileWeightKg: number | null
}

export type NutritionProfile = {
  goal: NutritionGoal
  targetCaloriesKcal: number
  targetProteinG: number
  targetCarbsG: number
  targetFatG: number
  trainingDayBonusEnabled: boolean
  version: number
  recommendation: Targets
  adaptiveTdee: AdaptiveTdee
}

export type ProfileInput = {
  operationId: string
  occurredAt: string
  goal: NutritionGoal
  targetCaloriesKcal: number
  targetProteinG: number
  targetCarbsG: number
  targetFatG: number
  trainingDayBonusEnabled: boolean
  version: number
}

export type MealCalendarDay = { date: string; mealCount: number; caloriesKcal: number }
export type MealCalendar = { month: string; days: MealCalendarDay[] }

export type Template = {
  id: string
  name: string
  defaultMealType: MealType
  oilLevel: OilLevel
  totals: Targets
  useCount: number
  lastUsedAt: string | null
  version: number
  items: MealItem[]
}

export type TemplateInput = {
  operationId: string
  occurredAt: string
  name: string
  defaultMealType: MealType
  oilLevel: OilLevel
  items: MealItemInput[]
  version: number
}

export type ParsedMealItem = {
  name: string
  estimatedGrams: number
  portionLabel: string | null
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type ParsedMeal = {
  title: string
  description?: string
  mealType: MealType
  oilLevel: OilLevel
  confidence: NutritionConfidence
  items: ParsedMealItem[]
  note: string
}

export type MealParseInput = {
  text: string
  imageDataUrl?: string
  mealTypeHint?: MealType
  date: string
  timeZone: string
}

export type AiMealLogAccepted = {
  jobId: string
  date: string
  status: 'PENDING'
  submittedAt: string
}

export type PendingMealLogItem = {
  jobId: string
  date: string
  submittedAt: string
}

export type PendingMealLogsResponse = {
  date: string | null
  items: PendingMealLogItem[]
}

export type MealRefineTurn = {
  instruction: string
  summary: string
}

export type MealRefineItemInput = {
  name: string
  estimatedGrams: number
  portionLabel: string | null
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export type MealRefineInput = {
  currentTitle: string
  currentDescription: string
  currentMealType: MealType
  currentOilLevel: OilLevel
  currentItems: MealRefineItemInput[]
  instruction?: string
  history?: MealRefineTurn[]
  date: string
  timeZone: string
}

export type RefinedMeal = {
  title: string
  description: string
  mealType: MealType
  oilLevel: OilLevel
  confidence: NutritionConfidence
  items: ParsedMealItem[]
  note: string
  changeSummary: string
}

export type MealInput = {
  operationId: string
  occurredAt: string
  mealDate: string
  mealType: MealType
  title: string
  oilLevel: OilLevel
  source?: MealEntrySource
  confidence?: NutritionConfidence | null
  rawInputSnapshot?: string | null
  workoutId?: string | null
  items: MealItemInput[]
  notes: string
  eatenAt: string
  saveAsTemplate: boolean
  templateName?: string
  version: number
}

export type Mutation = { operationId: string; occurredAt: string; version: number }

export type AdaptiveTdeeStatus = 'INSUFFICIENT_DATA' | 'READY'

export type WeightEntry = {
  id: string
  date: string
  weightKg: number | null
  trendWeightKg: number | null
  bodyFatPct: number | null
  chestCm: number | null
  waistCm: number | null
  hipCm: number | null
  armCm: number | null
  thighCm: number | null
  notes: string | null
  version: number
  updatedAt: string
}

export type WeightPoint = {
  date: string
  weightKg: number | null
  trendWeightKg: number | null
  bodyFatPct: number | null
  chestCm: number | null
  waistCm: number | null
  hipCm: number | null
  armCm: number | null
  thighCm: number | null
  notes: string | null
  version: number
}

export type WeightInput = {
  operationId: string
  occurredAt: string
  weightKg: number | null
  bodyFatPct?: number | null
  chestCm?: number | null
  waistCm?: number | null
  hipCm?: number | null
  armCm?: number | null
  thighCm?: number | null
  notes?: string | null
  version: number
}

export type MeasurementMetricSummary = {
  latest: number
  latestDate: string
  change: number | null
}

export type BodyMeasurementsSummary = {
  bodyFatPct: MeasurementMetricSummary | null
  chestCm: MeasurementMetricSummary | null
  waistCm: MeasurementMetricSummary | null
  hipCm: MeasurementMetricSummary | null
  armCm: MeasurementMetricSummary | null
  thighCm: MeasurementMetricSummary | null
}

export type WeeklyReportStatus = 'READY' | 'INSUFFICIENT_DATA'

export type WeeklyMetabolismReport = {
  id: string
  weekStartDate: string
  timeZone: string
  status: WeeklyReportStatus
  previousTdeeKcal: number | null
  currentTdeeKcal: number | null
  formulaTdeeKcal: number
  averageIntakeKcal: number | null
  trendWeightStartKg: number | null
  trendWeightEndKg: number | null
  weeklyRateKg: number | null
  goal: NutritionGoal
  recommendedTargets: Targets | null
  targetDeltaKcal: number | null
  summaryText: string
  appliedAt: string | null
  dismissedAt: string | null
  version: number
  createdAt: string
}

export type AdaptiveTdee = {
  status: AdaptiveTdeeStatus
  confidence: NutritionConfidence | null
  windowDays: number
  loggedMealDays: number
  requiredMealDays: number
  weightEntries: number
  requiredWeightEntries: number
  spanDays: number
  requiredSpanDays: number
  averageIntakeKcal: number | null
  trendChangeKg: number | null
  weeklyRateKg: number | null
  formulaTdeeKcal: number
  estimatedTdeeKcal: number | null
  goal: NutritionGoal
  currentBaseTargets: Targets
  recommendedTargets: Targets | null
  targetDeltaKcal: number | null
  calibrationSuggested: boolean
  recommendedByGoal: Partial<Record<NutritionGoal, Targets>> | null
}

export type WeightTrend = {
  days: number
  startDate: string
  endDate: string
  profileWeightKg: number | null
  todayEntry: WeightEntry | null
  latestEntry: WeightEntry | null
  startTrendWeightKg: number | null
  latestTrendWeightKg: number | null
  changeKg: number | null
  trendChangeKg: number | null
  weeklyRateKg: number | null
  lowestWeightKg: number | null
  highestWeightKg: number | null
  points: WeightPoint[]
  adaptiveTdee: AdaptiveTdee
  latestMeasurements?: BodyMeasurementsSummary | null
}

const base = '/api/v1/nutrition'

export function currentTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function localDateString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function shiftDate(value: string, days: number) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day, 12)
  date.setDate(date.getDate() + days)
  return localDateString(date)
}

function currentMonthString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function profilePath(timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ timeZone })
  return base + '/profile?' + params.toString()
}

export function dailyPath(date: string, timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ date, timeZone })
  return base + '/daily?' + params.toString()
}

export function calendarPath(month: string) {
  const params = new URLSearchParams({ month })
  return base + '/calendar?' + params.toString()
}

export function templatesPath() {
  return base + '/templates'
}

export function weightTrendPath(days: number, timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return base + '/weights?' + params.toString()
}

export function latestWeeklyReportPath(timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ timeZone })
  return base + '/weekly-reports/latest?' + params.toString()
}

export function readCachedDaily(date: string, timeZone = currentTimeZone()) {
  return readQuery<Daily>(dailyPath(date, timeZone))?.data
}

export function readCachedCalendar(month: string) {
  return readQuery<MealCalendar>(calendarPath(month))?.data
}

export function readCachedProfile(timeZone = currentTimeZone()) {
  return readQuery<NutritionProfile>(profilePath(timeZone))?.data
}

export function readCachedTemplates() {
  return readQuery<Template[]>(templatesPath())?.data
}

export function readCachedWeightTrend(days: number, timeZone = currentTimeZone()) {
  return readQuery<WeightTrend>(weightTrendPath(days, timeZone))?.data
}

export function readCachedLatestWeeklyReport(timeZone = currentTimeZone()) {
  return readQuery<WeeklyMetabolismReport>(latestWeeklyReportPath(timeZone))?.data
}

export function fetchProfile(signal?: AbortSignal, timeZone = currentTimeZone()) {
  const path = profilePath(timeZone)
  return fetchQuery(
    path,
    (nextSignal) => requestJson<NutritionProfile>(path, { signal: nextSignal }),
    {
      staleMs: 60_000,
      tags: ['nutrition', 'nutrition:profile'],
      signal,
    },
  )
}

export async function saveProfile(input: ProfileInput, timeZone = currentTimeZone()) {
  const path = profilePath(timeZone)
  const saved = await requestJson<NutritionProfile>(path, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition',
    'nutrition:profile',
    'nutrition:daily',
    'home:nutrition',
    'progress:weight',
    'progress:report',
  ])
  writeQuery(path, saved, { staleMs: 60_000, tags: ['nutrition', 'nutrition:profile'] })
  return saved
}

export function fetchDaily(date: string, timeZone = currentTimeZone(), signal?: AbortSignal) {
  const path = dailyPath(date, timeZone)
  const isToday = date === localDateString()
  return fetchQuery(path, (nextSignal) => requestJson<Daily>(path, { signal: nextSignal }), {
    staleMs: isToday ? 20_000 : 300_000,
    maxAgeMs: isToday ? 300_000 : 1_800_000,
    tags: ['nutrition', 'nutrition:daily', 'home:nutrition'],
    signal,
  })
}

export function fetchCalendar(month: string, signal?: AbortSignal) {
  const path = calendarPath(month)
  const isCurrent = month === currentMonthString()
  return fetchQuery(path, (nextSignal) => requestJson<MealCalendar>(path, { signal: nextSignal }), {
    staleMs: isCurrent ? 60_000 : 600_000,
    maxAgeMs: isCurrent ? 300_000 : 1_800_000,
    tags: ['nutrition', 'progress:meals'],
    signal,
  })
}

export async function createMeal(input: MealInput) {
  const created = await requestJson<Meal>(base + '/meals', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition',
    'nutrition:daily',
    'nutrition:profile',
    'nutrition:templates',
    'home:nutrition',
    'progress:meals',
    'progress:report',
  ])
  return created
}

export async function updateMeal(id: string, input: MealInput) {
  const updated = await requestJson<Meal>(base + '/meals/' + encodeURIComponent(id), {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition',
    'nutrition:daily',
    'nutrition:profile',
    'nutrition:templates',
    'home:nutrition',
    'progress:meals',
    'progress:report',
  ])
  return updated
}

export async function deleteMeal(id: string, input: Mutation) {
  await requestJson<void>(base + '/meals/' + encodeURIComponent(id), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition',
    'nutrition:daily',
    'nutrition:profile',
    'home:nutrition',
    'progress:meals',
    'progress:report',
  ])
}

export function fetchTemplates(signal?: AbortSignal) {
  const path = templatesPath()
  return fetchQuery(path, (nextSignal) => requestJson<Template[]>(path, { signal: nextSignal }), {
    staleMs: 120_000,
    tags: ['nutrition', 'nutrition:templates'],
    signal,
  })
}

export async function createTemplate(input: TemplateInput) {
  const created = await requestJson<Template>(base + '/templates', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  invalidateTags(['nutrition:templates'])
  return created
}

export async function updateTemplate(id: string, input: TemplateInput) {
  const updated = await requestJson<Template>(base + '/templates/' + encodeURIComponent(id), {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  invalidateTags(['nutrition:templates'])
  return updated
}

export async function deleteTemplate(id: string, input: Mutation) {
  await requestJson<void>(base + '/templates/' + encodeURIComponent(id), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
  invalidateTags(['nutrition:templates'])
}

export async function logTemplate(
  id: string,
  input: {
    operationId: string
    occurredAt: string
    mealDate: string
    mealType: MealType
    eatenAt: string
    saveAsTemplate: boolean
  },
) {
  const created = await requestJson<Meal>(base + '/templates/' + encodeURIComponent(id) + '/log', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition',
    'nutrition:daily',
    'nutrition:profile',
    'nutrition:templates',
    'home:nutrition',
    'progress:meals',
    'progress:report',
  ])
  return created
}

export function parseMeal(input: MealParseInput, signal?: AbortSignal) {
  return requestJson<ParsedMeal>('/api/v1/ai/inline/meal-parse', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 65000,
  })
}

export function submitAiMealLog(input: MealParseInput, signal?: AbortSignal) {
  return requestJson<AiMealLogAccepted>('/api/v1/ai/inline/meal-logs', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 15000,
  })
}

export function fetchPendingMealLogs(date?: string, signal?: AbortSignal) {
  const query = date ? '?date=' + encodeURIComponent(date) : ''
  return requestJson<PendingMealLogsResponse>('/api/v1/ai/inline/meal-logs/pending' + query, {
    signal,
  })
}

export function refineMeal(input: MealRefineInput, signal?: AbortSignal) {
  return requestJson<RefinedMeal>('/api/v1/ai/inline/meal-refine', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 65000,
  })
}

export function announceNutritionUpdated() {
  invalidateTags([
    'nutrition',
    'nutrition:daily',
    'nutrition:profile',
    'nutrition:templates',
    'home:nutrition',
    'progress:meals',
    'progress:report',
  ])
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('ji:nutrition-updated'))
}

export function announceWeightUpdated() {
  invalidateTags([
    'nutrition:daily',
    'nutrition:profile',
    'home:nutrition',
    'progress:weight',
    'progress:report',
    'account:profile',
  ])
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('ji:weight-updated'))
}

export function fetchWeightTrend(days: number, timeZone = currentTimeZone(), signal?: AbortSignal) {
  const path = weightTrendPath(days, timeZone)
  return fetchQuery(path, (nextSignal) => requestJson<WeightTrend>(path, { signal: nextSignal }), {
    staleMs: 60_000,
    tags: ['progress:weight'],
    signal,
  })
}

export async function saveWeightEntry(
  date: string,
  input: WeightInput,
  timeZone = currentTimeZone(),
) {
  const params = new URLSearchParams({ timeZone })
  const saved = await requestJson<WeightEntry>(
    base + '/weights/' + encodeURIComponent(date) + '?' + params.toString(),
    { method: 'PUT', body: JSON.stringify(input) },
  )
  invalidateTags([
    'nutrition:daily',
    'nutrition:profile',
    'home:nutrition',
    'progress:weight',
    'progress:report',
    'account:profile',
  ])
  return saved
}

export async function deleteWeightEntry(date: string, input: Mutation) {
  await requestJson<void>(base + '/weights/' + encodeURIComponent(date), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
  invalidateTags([
    'nutrition:daily',
    'nutrition:profile',
    'home:nutrition',
    'progress:weight',
    'progress:report',
    'account:profile',
  ])
}

export function fetchLatestWeeklyReport(timeZone = currentTimeZone(), signal?: AbortSignal) {
  const path = latestWeeklyReportPath(timeZone)
  return fetchQuery(
    path,
    (nextSignal) => requestJson<WeeklyMetabolismReport>(path, { signal: nextSignal }),
    {
      staleMs: 300_000,
      tags: ['progress:report'],
      signal,
    },
  )
}

export function fetchWeeklyReports(limit = 8, signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: String(limit) })
  const path = base + '/weekly-reports?' + params.toString()
  return fetchQuery(
    path,
    (nextSignal) => requestJson<WeeklyMetabolismReport[]>(path, { signal: nextSignal }),
    {
      staleMs: 300_000,
      tags: ['progress:report'],
      signal,
    },
  )
}

export async function applyWeeklyReport(id: string, input: Mutation) {
  const updated = await requestJson<WeeklyMetabolismReport>(
    base + '/weekly-reports/' + encodeURIComponent(id) + '/apply',
    { method: 'POST', body: JSON.stringify(input) },
  )
  invalidateTags([
    'progress:report',
    'nutrition',
    'nutrition:profile',
    'nutrition:daily',
    'home:nutrition',
    'progress:weight',
  ])
  writeQuery(latestWeeklyReportPath(), updated, { staleMs: 300_000, tags: ['progress:report'] })
  return updated
}

export async function dismissWeeklyReport(id: string, input: Mutation) {
  const updated = await requestJson<WeeklyMetabolismReport>(
    base + '/weekly-reports/' + encodeURIComponent(id) + '/dismiss',
    { method: 'POST', body: JSON.stringify(input) },
  )
  invalidateTags(['progress:report'])
  writeQuery(latestWeeklyReportPath(), updated, { staleMs: 300_000, tags: ['progress:report'] })
  return updated
}
