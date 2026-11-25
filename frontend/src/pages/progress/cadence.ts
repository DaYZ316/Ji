import type { MealCalendar, MealCalendarDay } from '@/shared/nutrition/api'
import type { WorkoutCalendar, WorkoutCalendarDay } from '@/shared/training/progress'

export type CadenceWorkoutStatus = 'none' | 'completed' | 'partial' | 'abandoned'

export type CadenceDay = {
  date: string
  dayNum: number
  dayOfWeek: number
  isMonday: boolean
  isWeekend: boolean
  isToday: boolean
  isFuture: boolean
  workoutRecords: number
  completedSets: number
  workoutStatus: CadenceWorkoutStatus
  mealCount: number
  caloriesKcal: number
  trainingRatio: number
  nutritionRatio: number
  bothActive: boolean
}

export type MonthlyCadenceSummary = {
  month: string
  days: CadenceDay[]
  totalRecords: number
  totalSets: number
  totalMeals: number
  totalCalories: number
  trainingDays: number
  mealDays: number
  dualDays: number
  avgSetsPerWorkout: number
  avgTrainingSetsPerDay: number
  avgMealCalories: number
  avgTrainingRatio: number
  avgNutritionRatio: number
  latestActiveDate: string | null
}

export function currentMonthString(now = new Date()): string {
  return `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNum] = month.split('-').map(Number)
  const date = new Date(year, monthNum - 1 + delta, 1, 12)
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function formatMonthLabel(month: string, locale: string): string {
  const [year, monthNum] = month.split('-').map(Number)
  const date = new Date(year, monthNum - 1, 15, 12)
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short' }).format(date)
}

export function formatShortMonthDay(date: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(date)
  return match ? `${match[1]}/${match[2]}` : date
}

function resolveWorkoutStatus(day: WorkoutCalendarDay | undefined): CadenceWorkoutStatus {
  if (!day || day.recordCount <= 0) return 'none'
  if (day.completed > 0) return 'completed'
  if (day.endedEarly > 0) return 'partial'
  return 'abandoned'
}

export function buildMonthlyCadence(
  month: string,
  today: string,
  workoutCalendar?: WorkoutCalendar,
  mealCalendar?: MealCalendar,
): MonthlyCadenceSummary {
  const [year, monthNum] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthNum, 0).getDate()

  const workoutByDate = new Map<string, WorkoutCalendarDay>()
  for (const entry of workoutCalendar?.days ?? []) {
    workoutByDate.set(entry.date, entry)
  }

  const mealByDate = new Map<string, MealCalendarDay>()
  for (const entry of mealCalendar?.days ?? []) {
    mealByDate.set(entry.date, entry)
  }

  let maxSets = 0
  let maxCalories = 0
  let totalRecords = 0
  let totalSets = 0
  let totalMeals = 0
  let totalCalories = 0
  let trainingDays = 0
  let mealDays = 0
  let dualDays = 0
  let latestActiveDate: string | null = null

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const date = `${month}-${String(dayNum).padStart(2, '0')}`
    const workout = workoutByDate.get(date)
    const meal = mealByDate.get(date)
    const sets = workout?.completedSets ?? 0
    const records = workout?.recordCount ?? 0
    const meals = meal?.mealCount ?? 0
    const calories = meal?.caloriesKcal ?? 0

    if (sets > maxSets) maxSets = sets
    if (records > 0 && maxSets === 0) maxSets = 1
    if (calories > maxCalories) maxCalories = calories
    if (meals > 0 && maxCalories === 0) maxCalories = 1

    totalRecords += records
    totalSets += sets
    totalMeals += meals
    totalCalories += calories
    if (records > 0) trainingDays += 1
    if (meals > 0) mealDays += 1
    if (records > 0 && meals > 0) dualDays += 1
    if (records > 0 || meals > 0) latestActiveDate = date
  }

  const days: CadenceDay[] = Array.from({ length: daysInMonth }, (_, index) => {
    const dayNum = index + 1
    const date = `${month}-${String(dayNum).padStart(2, '0')}`
    const dayOfWeek = new Date(year, monthNum - 1, dayNum, 12).getDay()
    const workout = workoutByDate.get(date)
    const meal = mealByDate.get(date)
    const workoutRecords = workout?.recordCount ?? 0
    const completedSets = workout?.completedSets ?? 0
    const mealCount = meal?.mealCount ?? 0
    const caloriesKcal = meal?.caloriesKcal ?? 0

    const trainingRatio =
      workoutRecords > 0
        ? Math.max(
            0.18,
            Math.min(1, (completedSets > 0 ? completedSets : 1) / Math.max(1, maxSets)),
          )
        : 0
    const nutritionRatio =
      mealCount > 0
        ? Math.max(
            0.18,
            Math.min(1, (caloriesKcal > 0 ? caloriesKcal : 1) / Math.max(1, maxCalories)),
          )
        : 0

    return {
      date,
      dayNum,
      dayOfWeek,
      isMonday: dayOfWeek === 1,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isToday: date === today,
      isFuture: date > today,
      workoutRecords,
      completedSets,
      workoutStatus: resolveWorkoutStatus(workout),
      mealCount,
      caloriesKcal,
      trainingRatio,
      nutritionRatio,
      bothActive: workoutRecords > 0 && mealCount > 0,
    }
  })

  const avgSetsPerWorkout = totalRecords > 0 ? Math.round(totalSets / totalRecords) : 0
  const avgTrainingSetsPerDay = trainingDays > 0 ? Math.round(totalSets / trainingDays) : 0
  const avgMealCalories = mealDays > 0 ? Math.round(totalCalories / mealDays) : 0
  const avgTrainingRatio =
    trainingDays > 0 && maxSets > 0 && avgTrainingSetsPerDay > 0
      ? Math.max(0.18, Math.min(1, avgTrainingSetsPerDay / maxSets))
      : 0
  const avgNutritionRatio =
    mealDays > 0 && maxCalories > 0 && avgMealCalories > 0
      ? Math.max(0.18, Math.min(1, avgMealCalories / maxCalories))
      : 0

  return {
    month,
    days,
    totalRecords,
    totalSets,
    totalMeals,
    totalCalories,
    trainingDays,
    mealDays,
    dualDays,
    avgSetsPerWorkout,
    avgTrainingSetsPerDay,
    avgMealCalories,
    avgTrainingRatio,
    avgNutritionRatio,
    latestActiveDate,
  }
}
