import type { MealItem, MealItemInput, OilLevel } from './api'

export const oilFactors: Record<OilLevel, number> = {
  LIGHT: 0.85,
  NORMAL: 1,
  HEAVY: 1.2,
}

const round1 = (value: number) => Math.round(value * 10) / 10

export type OilNumbers = {
  baseCaloriesKcal: number
  baseFatG: number
  proteinG: number
  carbsG: number
}

/** Lossless oil switch: only fat and calories change, and switching back restores the baseline. */
export function recalculateOil(item: OilNumbers, level: OilLevel) {
  const fat = round1(item.baseFatG * oilFactors[level])
  const calories = Math.max(0, Math.round(item.baseCaloriesKcal + (fat - item.baseFatG) * 9))
  return { caloriesKcal: calories, fatG: fat }
}

export function applyOil<T extends OilNumbers & Record<string, unknown>>(
  item: T,
  level: OilLevel,
): T {
  const { caloriesKcal, fatG } = recalculateOil(item, level)
  return { ...item, caloriesKcal, fatG }
}

export function withOilLevel<T extends MealItem>(items: readonly T[], level: OilLevel): T[] {
  return items.map((item) => ({ ...item, ...recalculateOil(item, level) }))
}

/** After a manual fat/calorie edit, store a baseline that reproduces the shown values at this level. */
export function rebaseItem<T extends MealItem>(item: T, level: OilLevel): T {
  const factor = oilFactors[level]
  const baseFat = round1(item.fatG / factor)
  const baseCalories = Math.max(0, Math.round(item.caloriesKcal - (item.fatG - baseFat) * 9))
  return { ...item, baseFatG: Math.max(0, baseFat), baseCaloriesKcal: baseCalories }
}

export function toMealItemInputs(items: readonly MealItem[]): MealItemInput[] {
  return items.map((item) => ({
    name: item.name,
    estimatedGrams: item.estimatedGrams,
    portionLabel: item.portionLabel,
    caloriesKcal: item.caloriesKcal,
    proteinG: item.proteinG,
    carbsG: item.carbsG,
    fatG: item.fatG,
    baseCaloriesKcal: item.baseCaloriesKcal,
    baseFatG: item.baseFatG,
  }))
}

export function sumItems(items: readonly (OilNumbers & { caloriesKcal: number; fatG: number })[]) {
  return items.reduce(
    (total, item) => ({
      caloriesKcal: total.caloriesKcal + item.caloriesKcal,
      proteinG: round1(total.proteinG + item.proteinG),
      carbsG: round1(total.carbsG + item.carbsG),
      fatG: round1(total.fatG + item.fatG),
    }),
    { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  )
}
