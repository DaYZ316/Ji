import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MealType, OilLevel } from '@/shared/nutrition/api'
import { rebaseItem, recalculateOil, sumItems, withOilLevel } from '@/shared/nutrition/oilMath'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import type { MealDraft } from './draft'
import { newItem } from './draft'
import styles from './NutritionPage.module.css'

const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'POST_WORKOUT']
const OIL_LEVELS: OilLevel[] = ['LIGHT', 'NORMAL', 'HEAVY']

function numeric(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

export function MealConfirmCard({
  draft,
  saving,
  onChange,
  onSave,
  onCancel,
}: {
  draft: MealDraft
  saving: boolean
  onChange: (draft: MealDraft) => void
  onSave: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation('nutrition')
  const [error, setError] = useState<string>()
  const totals = sumItems(draft.items)
  const confidence = draft.confidence

  function updateItem(index: number, patch: Partial<MealDraft['items'][number]>) {
    const items = draft.items.map((item, position) => {
      if (position !== index) return item
      const next = { ...item, ...patch }
      return patch.caloriesKcal !== undefined || patch.fatG !== undefined
        ? rebaseItem(next, draft.oilLevel)
        : next
    })
    onChange({ ...draft, items })
  }

  function setItem(index: number, next: MealDraft['items'][number]) {
    onChange({
      ...draft,
      items: draft.items.map((item, position) => (position === index ? next : item)),
    })
  }

  function updateGrams(index: number, grams: number) {
    const item = draft.items[index]
    const previous = item.estimatedGrams
    if (previous <= 0 || grams <= 0) {
      setItem(index, { ...item, estimatedGrams: grams })
      return
    }
    const ratio = grams / previous
    const round1 = (value: number) => Math.round(value * 10) / 10
    const next = {
      ...item,
      estimatedGrams: grams,
      proteinG: round1(item.proteinG * ratio),
      carbsG: round1(item.carbsG * ratio),
      baseFatG: round1(item.baseFatG * ratio),
      baseCaloriesKcal: round1(item.baseCaloriesKcal * ratio),
    }
    setItem(index, { ...next, ...recalculateOil(next, draft.oilLevel) })
  }

  function changeOil(level: OilLevel) {
    onChange({ ...draft, oilLevel: level, items: withOilLevel(draft.items, level) })
  }

  function save() {
    if (draft.items.length === 0) {
      setError(t(($) => $.confirm.emptyItems))
      return
    }
    if (draft.items.some((item) => !item.name.trim())) {
      setError(t(($) => $.confirm.itemRequired))
      return
    }
    if (!draft.title.trim()) {
      setError(t(($) => $.confirm.titleRequired))
      return
    }
    setError(undefined)
    onSave()
  }

  return (
    <section className={styles.confirm} aria-labelledby="nutrition-confirm-title">
      <header className={styles.confirmHeader}>
        <div className={styles.confirmTitleGroup}>
          <h2 id="nutrition-confirm-title">
            {draft.id ? t(($) => $.confirm.editTitle) : t(($) => $.confirm.title)}
          </h2>
          <div className={styles.badges}>
            <span className={styles.badge}>{t(($) => $.sources[draft.source])}</span>
            {confidence && (
              <span className={styles.badge} data-tone="muted">
                {t(($) => $.confirm.confidence)} · {t(($) => $.confidence[confidence])}
              </span>
            )}
          </div>
        </div>
        <Button
          type="button"
          className={styles.iconButton}
          disabled={saving}
          aria-label={t(($) => $.confirm.close)}
          onClick={onCancel}
        >
          <CloseIcon />
        </Button>
      </header>

      <div className={styles.confirmBody}>
        <FloatingField label={t(($) => $.confirm.titleLabel)}>
          <input
            autoFocus
            value={draft.title}
            maxLength={100}
            disabled={saving}
            placeholder={t(($) => $.confirm.titlePlaceholder)}
            onChange={(event) => {
              onChange({ ...draft, title: event.target.value })
              if (error) setError(undefined)
            }}
          />
        </FloatingField>

        <div className={styles.fieldGroup}>
          <span className={styles.groupLabel}>{t(($) => $.confirm.mealType)}</span>
          <div className={styles.pillGroup} role="group" aria-label={t(($) => $.confirm.mealType)}>
            {MEAL_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={styles.pillOption}
                aria-pressed={draft.mealType === type}
                disabled={saving}
                onClick={() => onChange({ ...draft, mealType: type })}
              >
                {t(($) => $.mealTypes[type])}
              </button>
            ))}
          </div>
        </div>

        {draft.aiNote && (
          <p className={styles.aiNote}>
            <strong>{t(($) => $.confirm.note)}</strong> {draft.aiNote}
          </p>
        )}

        <div className={styles.itemHeading}>
          <h3>{t(($) => $.confirm.items)}</h3>
          <Button
            type="button"
            motion="drop"
            className={styles.raisedAction}
            disabled={saving}
            onClick={() => onChange({ ...draft, items: [...draft.items, newItem()] })}
          >
            <AddIcon />
            {t(($) => $.confirm.addItem)}
          </Button>
        </div>

        {draft.items.length === 0 ? (
          <p className={styles.emptyNote}>{t(($) => $.confirm.emptyItems)}</p>
        ) : (
          <ul className={styles.itemList}>
            {draft.items.map((item, index) => (
              <li key={item.clientKey} className={styles.itemCard}>
                <div className={styles.itemPrimary}>
                  <FloatingField label={t(($) => $.confirm.name)}>
                    <input
                      value={item.name}
                      maxLength={100}
                      disabled={saving}
                      onChange={(event) => {
                        updateItem(index, { name: event.target.value })
                        if (error) setError(undefined)
                      }}
                    />
                  </FloatingField>
                  <NumberField
                    picker={false}
                    label={t(($) => $.confirm.grams)}
                    unit={t(($) => $.units.g)}
                    min={0}
                    max={5000}
                    step={1}
                    disabled={saving}
                    value={item.estimatedGrams}
                    onValueChange={(value) => updateGrams(index, numeric(value))}
                  />
                  <Button
                    type="button"
                    className={styles.iconButton}
                    disabled={saving}
                    aria-label={t(($) => $.confirm.removeItem, { name: item.name || '—' })}
                    onClick={() =>
                      onChange({
                        ...draft,
                        items: draft.items.filter((_, position) => position !== index),
                      })
                    }
                  >
                    <CloseIcon />
                  </Button>
                </div>
                <div className={styles.itemMacros}>
                  <NumberField
                    picker={false}
                    label={t(($) => $.confirm.calories)}
                    unit={t(($) => $.units.kcal)}
                    min={0}
                    max={20000}
                    step={1}
                    disabled={saving}
                    value={item.caloriesKcal}
                    onValueChange={(value) => updateItem(index, { caloriesKcal: numeric(value) })}
                  />
                  <NumberField
                    picker={false}
                    label={t(($) => $.confirm.protein)}
                    unit={t(($) => $.units.g)}
                    min={0}
                    max={2000}
                    step={0.1}
                    disabled={saving}
                    value={item.proteinG}
                    onValueChange={(value) => updateItem(index, { proteinG: numeric(value) })}
                  />
                  <NumberField
                    picker={false}
                    label={t(($) => $.confirm.carbs)}
                    unit={t(($) => $.units.g)}
                    min={0}
                    max={2000}
                    step={0.1}
                    disabled={saving}
                    value={item.carbsG}
                    onValueChange={(value) => updateItem(index, { carbsG: numeric(value) })}
                  />
                  <NumberField
                    picker={false}
                    label={t(($) => $.confirm.fat)}
                    unit={t(($) => $.units.g)}
                    min={0}
                    max={2000}
                    step={0.1}
                    disabled={saving}
                    value={item.fatG}
                    onValueChange={(value) => updateItem(index, { fatG: numeric(value) })}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.fieldGroup}>
          <span className={styles.groupLabel}>{t(($) => $.confirm.oil)}</span>
          <div className={styles.pillTrack} role="group" aria-label={t(($) => $.confirm.oil)}>
            {OIL_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                className={styles.trackOption}
                aria-pressed={draft.oilLevel === level}
                disabled={saving}
                onClick={() => changeOil(level)}
              >
                {t(($) => $.oils[level])}
              </button>
            ))}
          </div>
        </div>

        <dl className={styles.confirmTotals}>
          <div>
            <dt>{t(($) => $.confirm.calories)}</dt>
            <dd>
              <span className={styles.sportFigure}>{Math.round(totals.caloriesKcal)}</span>
              <span className={styles.unit}>{t(($) => $.units.kcal)}</span>
            </dd>
          </div>
          <div>
            <dt>{t(($) => $.confirm.protein)}</dt>
            <dd>
              <span className={styles.sportFigure}>{totals.proteinG}</span>
              <span className={styles.unit}>{t(($) => $.units.g)}</span>
            </dd>
          </div>
          <div>
            <dt>{t(($) => $.confirm.carbs)}</dt>
            <dd>
              <span className={styles.sportFigure}>{totals.carbsG}</span>
              <span className={styles.unit}>{t(($) => $.units.g)}</span>
            </dd>
          </div>
          <div>
            <dt>{t(($) => $.confirm.fat)}</dt>
            <dd>
              <span className={styles.sportFigure}>{totals.fatG}</span>
              <span className={styles.unit}>{t(($) => $.units.g)}</span>
            </dd>
          </div>
        </dl>

        <FloatingField label={t(($) => $.confirm.notes)}>
          <input
            value={draft.notes}
            maxLength={500}
            disabled={saving}
            placeholder={t(($) => $.confirm.notesPlaceholder)}
            onChange={(event) => onChange({ ...draft, notes: event.target.value })}
          />
        </FloatingField>

        <Checkbox
          className={styles.favoriteCheck}
          checked={draft.saveAsTemplate}
          disabled={saving}
          onChange={(event) => onChange({ ...draft, saveAsTemplate: event.currentTarget.checked })}
        >
          {t(($) => $.confirm.saveAsTemplate)}
        </Checkbox>

        {draft.saveAsTemplate && (
          <FloatingField label={t(($) => $.confirm.templateName)}>
            <input
              value={draft.templateName}
              maxLength={100}
              disabled={saving}
              placeholder={t(($) => $.confirm.templateNamePlaceholder)}
              onChange={(event) => onChange({ ...draft, templateName: event.target.value })}
            />
          </FloatingField>
        )}

        {error && (
          <p className={styles.composerError} role="alert">
            {error}
          </p>
        )}

        <div className={styles.confirmActions}>
          <Button
            type="button"
            motion="rise"
            className={styles.raisedAction}
            disabled={saving}
            onClick={onCancel}
          >
            {t(($) => $.confirm.cancel)}
          </Button>
          <LoadingButton
            type="button"
            busy={saving}
            busyLabel={t(($) => $.confirm.saving)}
            disabled={saving}
            onClick={save}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.confirm.save)} />
          </LoadingButton>
        </div>
      </div>
    </section>
  )
}
