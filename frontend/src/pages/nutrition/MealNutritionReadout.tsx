import { useTranslation } from 'react-i18next'
import type { MealItem } from '@/shared/nutrition/api'
import { MacroSplitBar } from '@/shared/nutrition/MacroSplitBar'
import styles from './NutritionPage.module.css'

export type MacroShares = {
  proteinPct: number
  carbsPct: number
  fatPct: number
}

function formatMacroAmount(value: number) {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

/**
 * Prominent three-column macro readout deck used in meal timeline and favorite rows.
 * Uses inline `<span>` elements so it remains valid inside expandable row `<button>` toggles.
 */
export function MealMacroDeck({
  proteinG,
  carbsG,
  fatG,
  shares,
}: {
  proteinG: number
  carbsG: number
  fatG: number
  shares: MacroShares | null
}) {
  const { t } = useTranslation('nutrition')
  const unitG = t(($) => $.units.g)
  const cells = [
    {
      macro: 'protein' as const,
      label: t(($) => $.summary.protein),
      value: proteinG,
      pct: shares?.proteinPct ?? null,
    },
    {
      macro: 'carbs' as const,
      label: t(($) => $.summary.carbs),
      value: carbsG,
      pct: shares?.carbsPct ?? null,
    },
    {
      macro: 'fat' as const,
      label: t(($) => $.summary.fat),
      value: fatG,
      pct: shares?.fatPct ?? null,
    },
  ]

  return (
    <span className={styles.mealMacroDeck}>
      <span className={styles.mealMacroGrid}>
        {cells.map((cell) => (
          <span key={cell.macro} className={styles.mealMacroCell} data-macro={cell.macro}>
            <span className={styles.mealMacroHead}>
              <span className={styles.mealMacroLabel}>{cell.label}</span>
              {cell.pct !== null && <span className={styles.mealMacroPct}>{cell.pct}%</span>}
            </span>
            <span className={styles.mealMacroValue}>
              <strong className={styles.mealMacroFigure}>{formatMacroAmount(cell.value)}</strong>
              <span className={styles.mealMacroUnit}>{unitG}</span>
            </span>
          </span>
        ))}
      </span>
      {shares && (
        <MacroSplitBar
          className={styles.mealMacroBar}
          proteinPct={shares.proteinPct}
          carbsPct={shares.carbsPct}
          fatPct={shares.fatPct}
        />
      )}
    </span>
  )
}

/**
 * Unified ingredient nutrition row displaying calories and all three macronutrients.
 */
export function IngredientNutritionRow({
  item,
  className,
}: {
  item: Pick<
    MealItem,
    'name' | 'portionLabel' | 'estimatedGrams' | 'caloriesKcal' | 'proteinG' | 'carbsG' | 'fatG'
  >
  className?: string
}) {
  const { t } = useTranslation('nutrition')
  const unitG = t(($) => $.units.g)
  const portion = item.portionLabel
    ? ` · ${item.portionLabel}`
    : item.estimatedGrams > 0
      ? ` · ${item.estimatedGrams}${unitG}`
      : ''

  const macros = [
    { macro: 'protein' as const, label: t(($) => $.summary.protein), value: item.proteinG },
    { macro: 'carbs' as const, label: t(($) => $.summary.carbs), value: item.carbsG },
    { macro: 'fat' as const, label: t(($) => $.summary.fat), value: item.fatG },
  ]

  return (
    <li className={className ? `${styles.mealItemRow} ${className}` : styles.mealItemRow}>
      <span className={styles.mealItemName}>
        <strong>{item.name}</strong>
        {portion}
      </span>
      <span className={styles.itemKcal}>
        <strong className={styles.itemKcalFigure}>{Math.round(item.caloriesKcal)}</strong>
        <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
      </span>
      <span className={styles.itemMacroPills}>
        {macros.map((entry) => (
          <span key={entry.macro} className={styles.itemMacroBadge} data-macro={entry.macro}>
            <span className={styles.itemMacroLabel}>{entry.label}</span>
            <span className={styles.itemMacroVal}>
              <strong>{formatMacroAmount(entry.value)}</strong>
              <span className={styles.itemMacroUnit}>{unitG}</span>
            </span>
          </span>
        ))}
      </span>
    </li>
  )
}
