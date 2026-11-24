import type {
  Meal,
  MealEntrySource,
  MealInput,
  MealItem,
  MealRefineInput,
  MealRefineTurn,
  MealType,
  NutritionConfidence,
  OilLevel,
  ParsedMeal,
  ParsedMealItem,
  RefinedMeal,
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
  aiDescription: string
  syncedDescription: string
  previewImageDataUrl?: string
  refineHistory: MealRefineTurn[]
  /** Retained across failed attempts so an uncertain write can be replayed idempotently. */
  operationId?: string
  occurredAt?: string
}

export function buildFallbackDescription(
  title: string,
  items: readonly { name: string; estimatedGrams: number; portionLabel: string | null }[],
): string {
  const parts = items
    .map((item) => {
      const name = item.name.trim()
      if (!name) return ''
      if (item.portionLabel?.trim()) return `${name}（${item.portionLabel.trim()}）`
      if (item.estimatedGrams > 0) return `${name}（约 ${Math.round(item.estimatedGrams)}g）`
      return name
    })
    .filter(Boolean)
  const cleanTitle = title.trim()
  if (parts.length === 0) return cleanTitle
  const text = cleanTitle ? `${cleanTitle}，包含 ${parts.join('、')}` : parts.join('、')
  return text.slice(0, 500)
}

function toDraftItems(items: readonly ParsedMealItem[], oilLevel: OilLevel): DraftMealItem[] {
  const baseItems: DraftMealItem[] = items.map((item) => ({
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
  return withOilLevel(baseItems, oilLevel)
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
    aiDescription: '',
    syncedDescription: '',
    refineHistory: [],
  }
}

export function parsedDraft(
  parsed: ParsedMeal,
  mealDate: string,
  options?: {
    source?: MealEntrySource
    previewImageDataUrl?: string
    rawInputSnapshot?: string | null
    mealType?: MealType
  },
): MealDraft {
  const aiDescription =
    parsed.description?.trim() || buildFallbackDescription(parsed.title, parsed.items)
  return {
    ...emptyDraft(mealDate, options?.mealType ?? parsed.mealType),
    title: parsed.title,
    oilLevel: parsed.oilLevel,
    source: options?.source ?? (parsed.items.length > 0 ? 'AI_TEXT' : 'MANUAL'),
    confidence: parsed.confidence,
    rawInputSnapshot: options?.rawInputSnapshot ?? null,
    items: toDraftItems(parsed.items, parsed.oilLevel),
    aiNote: parsed.note,
    aiDescription,
    syncedDescription: aiDescription,
    previewImageDataUrl: options?.previewImageDataUrl,
    refineHistory: [],
  }
}

export function applyRefinedMeal(
  current: MealDraft,
  refined: RefinedMeal,
  instruction?: string,
): MealDraft {
  const nextDescription =
    refined.description.trim() || buildFallbackDescription(refined.title, refined.items)
  const cleanInstruction = instruction?.trim()
  const nextHistory = cleanInstruction
    ? [
        ...current.refineHistory,
        { instruction: cleanInstruction, summary: refined.changeSummary.trim() },
      ].slice(-6)
    : current.refineHistory
  return {
    ...current,
    mealType: refined.mealType,
    title: refined.title,
    oilLevel: refined.oilLevel,
    confidence: refined.confidence,
    items: toDraftItems(refined.items, refined.oilLevel),
    aiNote: refined.note,
    aiDescription: nextDescription,
    syncedDescription: nextDescription,
    refineHistory: nextHistory,
    operationId: undefined,
    occurredAt: undefined,
  }
}

export function toRefineInput(
  draft: MealDraft,
  instruction: string | undefined,
  timeZone: string,
): MealRefineInput {
  const currentDescription = (
    draft.aiDescription.trim() ||
    buildFallbackDescription(draft.title, draft.items) ||
    draft.title.trim()
  ).slice(0, 800)
  const cleanInstruction = instruction?.trim()
  return {
    currentTitle: (draft.title.trim() || buildFallbackDescription('', draft.items) || '本餐').slice(
      0,
      100,
    ),
    currentDescription,
    currentMealType: draft.mealType,
    currentOilLevel: draft.oilLevel,
    // Always send the restaurant baseline so oil switches never compound across refinements.
    currentItems: draft.items
      .filter((item) => item.name.trim().length > 0)
      .slice(0, 30)
      .map((item) => ({
        name: item.name.trim().slice(0, 100),
        estimatedGrams: Math.min(5000, Math.max(0, item.estimatedGrams)),
        portionLabel: item.portionLabel ? item.portionLabel.trim().slice(0, 40) : null,
        caloriesKcal: Math.min(20000, Math.max(0, item.baseCaloriesKcal)),
        proteinG: Math.min(2000, Math.max(0, item.proteinG)),
        carbsG: Math.min(2000, Math.max(0, item.carbsG)),
        fatG: Math.min(2000, Math.max(0, item.baseFatG)),
      })),
    instruction: cleanInstruction ? cleanInstruction.slice(0, 300) : undefined,
    history: draft.refineHistory
      .filter((turn) => turn.instruction.trim().length > 0)
      .slice(-6)
      .map((turn) => ({
        instruction: turn.instruction.trim().slice(0, 300),
        summary: turn.summary.trim().slice(0, 200),
      })),
    date: draft.mealDate,
    timeZone,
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
    aiDescription: meal.rawInputSnapshot ?? '',
    syncedDescription: meal.rawInputSnapshot ?? '',
    refineHistory: [],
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
    aiDescription: '',
    syncedDescription: '',
    refineHistory: [],
  }
}

export function draftInput(draft: MealDraft): MealInput {
  const snapshot =
    draft.source === 'AI_IMAGE' || draft.source === 'AI_TEXT'
      ? draft.aiDescription.trim().slice(0, 2000) || draft.rawInputSnapshot
      : draft.rawInputSnapshot
  return {
    operationId: draft.operationId ?? crypto.randomUUID(),
    occurredAt: draft.occurredAt ?? new Date().toISOString(),
    mealDate: draft.mealDate,
    mealType: draft.mealType,
    title: draft.title.trim(),
    oilLevel: draft.oilLevel,
    source: draft.source,
    confidence: draft.confidence,
    rawInputSnapshot: snapshot,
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
