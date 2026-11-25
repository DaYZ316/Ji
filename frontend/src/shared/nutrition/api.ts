import { requestJson } from '@/shared/api/client'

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

export type PostWorkoutPreset = {
  code: string
  title: string
  totals: Targets
  items: MealItemInput[]
}

export type PostWorkoutSuggestion = {
  workoutId: string
  recorded: boolean
  suggested: Targets
  presets: PostWorkoutPreset[]
}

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

export function fetchProfile(signal?: AbortSignal, timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ timeZone })
  return requestJson<NutritionProfile>(base + '/profile?' + params.toString(), { signal })
}

export function saveProfile(input: ProfileInput, timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ timeZone })
  return requestJson<NutritionProfile>(base + '/profile?' + params.toString(), {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function fetchDaily(date: string, timeZone = currentTimeZone(), signal?: AbortSignal) {
  const params = new URLSearchParams({ date, timeZone })
  return requestJson<Daily>(base + '/daily?' + params.toString(), { signal })
}

export function fetchCalendar(month: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ month })
  return requestJson<MealCalendar>(base + '/calendar?' + params.toString(), { signal })
}

export function createMeal(input: MealInput) {
  return requestJson<Meal>(base + '/meals', { method: 'POST', body: JSON.stringify(input) })
}

export function updateMeal(id: string, input: MealInput) {
  return requestJson<Meal>(base + '/meals/' + encodeURIComponent(id), {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deleteMeal(id: string, input: Mutation) {
  return requestJson<void>(base + '/meals/' + encodeURIComponent(id), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
}

export function fetchTemplates(signal?: AbortSignal) {
  return requestJson<Template[]>(base + '/templates', { signal })
}

export function createTemplate(input: TemplateInput) {
  return requestJson<Template>(base + '/templates', { method: 'POST', body: JSON.stringify(input) })
}

export function updateTemplate(id: string, input: TemplateInput) {
  return requestJson<Template>(base + '/templates/' + encodeURIComponent(id), {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deleteTemplate(id: string, input: Mutation) {
  return requestJson<void>(base + '/templates/' + encodeURIComponent(id), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
}

export function logTemplate(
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
  return requestJson<Meal>(base + '/templates/' + encodeURIComponent(id) + '/log', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function parseMeal(input: MealParseInput, signal?: AbortSignal) {
  return requestJson<ParsedMeal>('/api/v1/ai/inline/meal-parse', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 28000,
  })
}

export function refineMeal(input: MealRefineInput, signal?: AbortSignal) {
  return requestJson<RefinedMeal>('/api/v1/ai/inline/meal-refine', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
    timeoutMs: 28000,
  })
}

export function fetchPostWorkoutSuggestion(
  workoutId: string,
  timeZone = currentTimeZone(),
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ timeZone })
  return requestJson<PostWorkoutSuggestion>(
    base +
      '/workouts/' +
      encodeURIComponent(workoutId) +
      '/post-workout-suggestion?' +
      params.toString(),
    { signal },
  )
}

export function announceNutritionUpdated() {
  window.dispatchEvent(new Event('ji:nutrition-updated'))
}

export function announceWeightUpdated() {
  window.dispatchEvent(new Event('ji:weight-updated'))
}

export function fetchWeightTrend(days: number, timeZone = currentTimeZone(), signal?: AbortSignal) {
  const params = new URLSearchParams({ days: String(days), timeZone })
  return requestJson<WeightTrend>(base + '/weights?' + params.toString(), { signal })
}

export function saveWeightEntry(date: string, input: WeightInput, timeZone = currentTimeZone()) {
  const params = new URLSearchParams({ timeZone })
  return requestJson<WeightEntry>(
    base + '/weights/' + encodeURIComponent(date) + '?' + params.toString(),
    { method: 'PUT', body: JSON.stringify(input) },
  )
}

export function deleteWeightEntry(date: string, input: Mutation) {
  return requestJson<void>(base + '/weights/' + encodeURIComponent(date), {
    method: 'DELETE',
    body: JSON.stringify(input),
  })
}

export function fetchLatestWeeklyReport(timeZone = currentTimeZone(), signal?: AbortSignal) {
  const params = new URLSearchParams({ timeZone })
  return requestJson<WeeklyMetabolismReport>(base + '/weekly-reports/latest?' + params.toString(), {
    signal,
  })
}

export function fetchWeeklyReports(limit = 8, signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: String(limit) })
  return requestJson<WeeklyMetabolismReport[]>(base + '/weekly-reports?' + params.toString(), {
    signal,
  })
}

export function applyWeeklyReport(id: string, input: Mutation) {
  return requestJson<WeeklyMetabolismReport>(
    base + '/weekly-reports/' + encodeURIComponent(id) + '/apply',
    { method: 'POST', body: JSON.stringify(input) },
  )
}

export function dismissWeeklyReport(id: string, input: Mutation) {
  return requestJson<WeeklyMetabolismReport>(
    base + '/weekly-reports/' + encodeURIComponent(id) + '/dismiss',
    { method: 'POST', body: JSON.stringify(input) },
  )
}
