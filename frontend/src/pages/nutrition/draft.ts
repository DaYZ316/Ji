import type {
  Meal,
  MealEntrySource,
  MealInput,
  MealItem,
  MealType,
  NutritionConfidence,
  OilLevel,
  ParsedMeal,
  Template,
} from '@/shared/nutrition/api'
import { toMealItemInputs, withOilLevel } from '@/shared/nutrition/oilMath'

export type DraftMealItem = MealItem & {
  clientKey: string
}

let fallbackItemKey = 0

function nextClientKey() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `meal-item-${++fallbackItemKey}`
}

export type MealDraft = {
  id?: string
  version: number
  mealDate: string
  mealType: MealType
  title: string
  oilLevel: OilLevel
  source: MealEntrySource
  confidence: NutritionConfidence | null
  rawInputSnapshot: string | null
  workoutId: string | null
  notes: string
  eatenAt: string
  items: DraftMealItem[]
  saveAsTemplate: boolean
  templateName: string
  aiNote: string
  /** Retained across failed attempts so an uncertain write can be replayed idempotently. */
  operationId?: string
  occurredAt?: string
}

export function emptyDraft(mealDate: string, mealType: MealType = 'LUNCH'): MealDraft {
  return {
    version: 0,
    mealDate,
    mealType,
    title: '',
    oilLevel: 'NORMAL',
    source: 'MANUAL',
    confidence: null,
    rawInputSnapshot: null,
    workoutId: null,
    notes: '',
    eatenAt: new Date().toISOString(),
    items: [newItem()],
    saveAsTemplate: false,
    templateName: '',
    aiNote: '',
  }
}

export function parsedDraft(parsed: ParsedMeal, mealDate: string): MealDraft {
  const baseItems: DraftMealItem[] = parsed.items.map((item) => ({
    clientKey: nextClientKey(),
    name: item.name,
    estimatedGrams: item.estimatedGrams,
    portionLabel: item.portionLabel,
    caloriesKcal: item.caloriesKcal,
    proteinG: item.proteinG,
    carbsG: item.carbsG,
    fatG: item.fatG,
    baseCaloriesKcal: item.caloriesKcal,
    baseFatG: item.fatG,
  }))
  return {
    ...emptyDraft(mealDate, parsed.mealType),
    title: parsed.title,
    oilLevel: parsed.oilLevel,
    source: parsed.items.length > 0 ? 'AI_TEXT' : 'MANUAL',
    confidence: parsed.confidence,
    items: withOilLevel(baseItems, parsed.oilLevel),
    aiNote: parsed.note,
  }
}

export function mealDraft(meal: Meal): MealDraft {
  return {
    id: meal.id,
    version: meal.version,
    mealDate: meal.mealDate,
    mealType: meal.mealType,
    title: meal.title,
    oilLevel: meal.oilLevel,
    source: meal.source,
    confidence: meal.confidence,
    rawInputSnapshot: meal.rawInputSnapshot,
    workoutId: meal.workoutId,
    notes: meal.notes,
    eatenAt: meal.eatenAt,
    items: meal.items.map((item) => ({
      clientKey: item.id ?? nextClientKey(),
      id: item.id,
      name: item.name,
      estimatedGrams: item.estimatedGrams,
      portionLabel: item.portionLabel,
      caloriesKcal: item.caloriesKcal,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      baseCaloriesKcal: item.baseCaloriesKcal,
      baseFatG: item.baseFatG,
    })),
    saveAsTemplate: false,
    templateName: '',
    aiNote: '',
  }
}

export function templateDraft(template: Template, mealDate: string): MealDraft {
  return {
    version: 0,
    mealDate,
    mealType: template.defaultMealType,
    title: template.name,
    oilLevel: template.oilLevel,
    source: 'TEMPLATE',
    confidence: null,
    rawInputSnapshot: null,
    workoutId: null,
    notes: '',
    eatenAt: new Date().toISOString(),
    items:
      template.items.length > 0
        ? template.items.map((item) => ({
            clientKey: nextClientKey(),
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
        : [newItem()],
    saveAsTemplate: false,
    templateName: '',
    aiNote: '',
  }
}

export function draftInput(draft: MealDraft): MealInput {
  return {
    operationId: draft.operationId ?? crypto.randomUUID(),
    occurredAt: draft.occurredAt ?? new Date().toISOString(),
    mealDate: draft.mealDate,
    mealType: draft.mealType,
    title: draft.title.trim(),
    oilLevel: draft.oilLevel,
    source: draft.source,
    confidence: draft.confidence,
    rawInputSnapshot: draft.rawInputSnapshot,
    workoutId: draft.workoutId,
    items: toMealItemInputs(draft.items),
    notes: draft.notes,
    eatenAt: draft.eatenAt,
    saveAsTemplate: draft.saveAsTemplate,
    templateName: draft.templateName.trim(),
    version: draft.version,
  }
}

export function newItem(): DraftMealItem {
  return {
    clientKey: nextClientKey(),
    name: '',
    estimatedGrams: 0,
    portionLabel: null,
    caloriesKcal: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    baseCaloriesKcal: 0,
    baseFatG: 0,
  }
}
