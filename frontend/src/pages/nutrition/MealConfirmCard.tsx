import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { MealType, OilLevel } from '@/shared/nutrition/api'
import { MacroSplitBar } from '@/shared/nutrition/MacroSplitBar'
import { rebaseItem, recalculateOil, sumItems, withOilLevel } from '@/shared/nutrition/oilMath'
import { JioIcon } from '@/shared/jio/JioIcon'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { TextButton } from '@/shared/ui/TextButton'
import { oilCalorieDelta } from './dateStrip'
import type { MealDraft } from './draft'
import { newItem } from './draft'
import { IngredientNutritionRow } from './MealNutritionReadout'
import styles from './NutritionPage.module.css'

const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'POST_WORKOUT']
const OIL_LEVELS: OilLevel[] = ['LIGHT', 'NORMAL', 'HEAVY']

function numeric(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function reducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function MealConfirmCard({
  draft,
  aiEnabled,
  saving,
  refining,
  onChange,
  onRefine,
  onCancelRefine,
  onSave,
  onCancel,
}: {
  draft: MealDraft
  aiEnabled: boolean
  saving: boolean
  refining: boolean
  onChange: (draft: MealDraft) => void
  onRefine: (instruction?: string) => Promise<boolean>
  onCancelRefine: () => void
  onSave: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation('nutrition')
  const isAiDraft =
    !draft.id && aiEnabled && (draft.source === 'AI_IMAGE' || draft.source === 'AI_TEXT')
  const [error, setError] = useState<string>()
  const [refineInstruction, setRefineInstruction] = useState('')
  const [itemsExpanded, setItemsExpanded] = useState(() => !isAiDraft)
  const [removingKeys, setRemovingKeys] = useState<string[]>([])
  const [oilFlash, setOilFlash] = useState(false)
  const draftRef = useRef(draft)
  const templateInputRef = useRef<HTMLInputElement>(null)
  const photoViewerRef = useRef<HTMLDialogElement>(null)
  const removeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const oilFlashTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => {
    const timers = removeTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
      if (oilFlashTimerRef.current !== undefined) {
        clearTimeout(oilFlashTimerRef.current)
      }
    }
  }, [])

  const locked = saving || refining
  const activeItems = draft.items.filter((item) => !removingKeys.includes(item.clientKey))
  const totals = sumItems(activeItems)
  const oilDelta = oilCalorieDelta(activeItems, draft.oilLevel)
  const confidence = draft.confidence
  const descriptionDirty =
    isAiDraft &&
    draft.aiDescription.trim().length > 0 &&
    draft.aiDescription.trim() !== draft.syncedDescription.trim()

  const proteinKcal = Math.max(0, totals.proteinG) * 4
  const carbsKcal = Math.max(0, totals.carbsG) * 4
  const fatKcal = Math.max(0, totals.fatG) * 9
  const totalMacroKcal = proteinKcal + carbsKcal + fatKcal
  const proteinPct = totalMacroKcal > 0 ? Math.round((proteinKcal / totalMacroKcal) * 100) : 0
  const carbsPct =
    totalMacroKcal > 0
      ? Math.min(100 - proteinPct, Math.round((carbsKcal / totalMacroKcal) * 100))
      : 0
  const fatPct = totalMacroKcal > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0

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

  function removeItem(clientKey: string) {
    if (removingKeys.includes(clientKey)) return
    if (reducedMotion()) {
      onChange({
        ...draft,
        items: draft.items.filter((item) => item.clientKey !== clientKey),
      })
      return
    }
    setRemovingKeys((current) => [...current, clientKey])
    const timer = setTimeout(() => {
      removeTimersRef.current.delete(clientKey)
      setRemovingKeys((current) => current.filter((key) => key !== clientKey))
      const latest = draftRef.current
      onChange({
        ...latest,
        items: latest.items.filter((item) => item.clientKey !== clientKey),
      })
    }, 260)
    removeTimersRef.current.set(clientKey, timer)
  }

  function changeOil(level: OilLevel) {
    if (locked || level === draft.oilLevel) return
    onChange({ ...draft, oilLevel: level, items: withOilLevel(draft.items, level) })
    if (!reducedMotion()) {
      setOilFlash(true)
      if (oilFlashTimerRef.current !== undefined) clearTimeout(oilFlashTimerRef.current)
      oilFlashTimerRef.current = setTimeout(() => {
        oilFlashTimerRef.current = undefined
        setOilFlash(false)
      }, 420)
    }
  }

  async function submitRefine(instruction?: string) {
    if (locked) return
    const trimmed = instruction?.trim()
    if (instruction !== undefined && !trimmed) return
    setError(undefined)
    const ok = await onRefine(trimmed)
    if (ok && trimmed) {
      setRefineInstruction('')
    }
  }

  function handleRefineKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submitRefine(refineInstruction)
    }
  }

  function save() {
    if (locked) return
    if (activeItems.length === 0) {
      setError(t(($) => $.confirm.emptyItems))
      return
    }
    if (activeItems.some((item) => !item.name.trim())) {
      setItemsExpanded(true)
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

  const oilAndTotalsSection = (
    <>
      <div className={styles.fieldGroup}>
        <div className={styles.oilHeader}>
          <span className={styles.groupLabel}>{t(($) => $.confirm.oil)}</span>
          <span
            className={styles.oilDeltaBadge}
            data-tone={oilDelta < 0 ? 'light' : oilDelta > 0 ? 'heavy' : 'normal'}
          >
            {draft.oilLevel === 'NORMAL'
              ? t(($) => $.confirm.oilNormalHint)
              : t(($) => $.confirm.oilDelta, {
                  delta: oilDelta > 0 ? `+${oilDelta}` : String(oilDelta),
                })}
          </span>
        </div>
        <fieldset className={styles.segmentFieldset} disabled={locked}>
          <div className={styles.segmentWrap}>
            <SegmentedControl
              label={t(($) => $.confirm.oil)}
              value={draft.oilLevel}
              options={OIL_LEVELS.map((level) => ({
                value: level,
                label: t(($) => $.oils[level]),
              }))}
              onChange={(value) => changeOil(value as OilLevel)}
              variant="option"
            />
          </div>
        </fieldset>
      </div>

      <div className={styles.confirmTotalsBlock}>
        <dl className={styles.confirmTotals} data-oil-flash={oilFlash || undefined}>
          <div className={styles.oilAffected}>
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
          <div className={styles.oilAffected}>
            <dt>{t(($) => $.confirm.fat)}</dt>
            <dd>
              <span className={styles.sportFigure}>{totals.fatG}</span>
              <span className={styles.unit}>{t(($) => $.units.g)}</span>
            </dd>
          </div>
        </dl>
        {totalMacroKcal > 0 && (
          <div className={styles.confirmMacroSplit}>
            <div className={styles.confirmMacroSplitText}>
              <span>{t(($) => $.confirm.macroSplitTitle)}</span>
              <span className={styles.macroLegend}>
                <span className={styles.macroLegendItem}>
                  <span
                    className={styles.macroLegendSwatch}
                    data-macro="protein"
                    aria-hidden="true"
                  />
                  <span>{t(($) => $.confirm.protein)}</span>
                  <strong>{proteinPct}%</strong>
                </span>
                <span className={styles.macroLegendItem}>
                  <span
                    className={styles.macroLegendSwatch}
                    data-macro="carbs"
                    aria-hidden="true"
                  />
                  <span>{t(($) => $.confirm.carbs)}</span>
                  <strong>{carbsPct}%</strong>
                </span>
                <span className={styles.macroLegendItem}>
                  <span className={styles.macroLegendSwatch} data-macro="fat" aria-hidden="true" />
                  <span>{t(($) => $.confirm.fat)}</span>
                  <strong>{fatPct}%</strong>
                </span>
              </span>
            </div>
            <MacroSplitBar
              className={styles.confirmMacroBar}
              proteinPct={proteinPct}
              carbsPct={carbsPct}
              fatPct={fatPct}
            />
          </div>
        )}
      </div>
    </>
  )

  return (
    <section className={styles.confirm} aria-labelledby="nutrition-confirm-title">
      <header className={styles.confirmHeader}>
        <div className={styles.confirmTitleGroup}>
          <div className={styles.headingWithAccent}>
            <h2 id="nutrition-confirm-title">
              {draft.id ? t(($) => $.confirm.editTitle) : t(($) => $.confirm.title)}
            </h2>
          </div>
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
          variant="secondary"
          shape="circle"
          disabled={saving}
          aria-label={t(($) => $.confirm.close)}
          onClick={onCancel}
        >
          <CloseIcon />
        </Button>
      </header>

      <div className={styles.confirmBody}>
        {isAiDraft && (
          <div className={styles.aiReviewPanel}>
            {draft.previewImageDataUrl && (
              <div className={styles.confirmPhotoRow}>
                <button
                  type="button"
                  className={styles.confirmPhotoThumb}
                  aria-label={t(($) => $.composer.zoomImage)}
                  onClick={() => photoViewerRef.current?.showModal()}
                >
                  <img src={draft.previewImageDataUrl} alt={t(($) => $.confirm.photoPreviewAlt)} />
                </button>
                <div className={styles.confirmPhotoCopy}>
                  <span>{t(($) => $.confirm.photoReferenceHint)}</span>
                  <TextButton
                    size="sm"
                    tone="muted"
                    onClick={() => photoViewerRef.current?.showModal()}
                  >
                    {t(($) => $.confirm.viewPhoto)}
                  </TextButton>
                </div>
                <ImageViewer
                  ref={photoViewerRef}
                  src={draft.previewImageDataUrl}
                  alt={t(($) => $.confirm.photoPreviewAlt)}
                  closeLabel={t(($) => $.composer.closeZoom)}
                  contained
                />
              </div>
            )}

            <FloatingField label={t(($) => $.confirm.descriptionLabel)}>
              <textarea
                value={draft.aiDescription}
                rows={3}
                maxLength={800}
                disabled={locked}
                placeholder={t(($) => $.confirm.descriptionPlaceholder)}
                onChange={(event) => {
                  onChange({ ...draft, aiDescription: event.target.value })
                  if (error) setError(undefined)
                }}
              />
            </FloatingField>

            <div
              className={styles.collapsibleSlot}
              data-open={descriptionDirty ? 'true' : undefined}
              aria-hidden={!descriptionDirty || undefined}
              inert={!descriptionDirty || undefined}
            >
              <div className={styles.collapsibleInner}>
                <div className={styles.recalcBanner}>
                  <span className={styles.recalcHint}>{t(($) => $.confirm.descriptionDirty)}</span>
                  <LoadingButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="compact"
                    motion="rise"
                    className={styles.raisedAction}
                    busy={refining}
                    busyLabel={t(($) => $.confirm.refining)}
                    disabled={locked || !descriptionDirty}
                    onClick={() => void submitRefine()}
                  >
                    {t(($) => $.confirm.recalculateFromDescription)}
                  </LoadingButton>
                </div>
              </div>
            </div>

            <div className={styles.refineBox}>
              <div className={styles.refineHeader}>
                <span className={styles.groupLabel}>{t(($) => $.confirm.refineLabel)}</span>
                <span className={styles.refineScopeBadge}>
                  {t(($) => $.confirm.refineScopeHint)}
                </span>
              </div>

              {draft.refineHistory.length > 0 && (
                <ul className={styles.refineHistory}>
                  {draft.refineHistory.map((turn, index) => (
                    <li key={`${turn.instruction}-${index}`} className={styles.refineTurn}>
                      <span className={styles.refineTurnUser}>{turn.instruction}</span>
                      {turn.summary && <span className={styles.refineTurnAi}>{turn.summary}</span>}
                    </li>
                  ))}
                </ul>
              )}

              <div className={styles.refineInputRow}>
                <FloatingField label={t(($) => $.confirm.refineInputLabel)}>
                  <input
                    value={refineInstruction}
                    maxLength={300}
                    disabled={locked}
                    placeholder={t(($) => $.confirm.refinePlaceholder)}
                    onChange={(event) => setRefineInstruction(event.target.value)}
                    onKeyDown={handleRefineKeyDown}
                  />
                </FloatingField>
                <LoadingButton
                  type="button"
                  variant="secondary"
                  width="compact"
                  motion="rise"
                  className={styles.raisedAction}
                  busy={refining}
                  busyLabel={t(($) => $.confirm.refining)}
                  disabled={locked || !refineInstruction.trim()}
                  onClick={() => void submitRefine(refineInstruction)}
                >
                  {t(($) => $.confirm.refineSubmit)}
                </LoadingButton>
              </div>

              <div
                className={styles.collapsibleSlot}
                data-open={refining ? 'true' : undefined}
                aria-hidden={!refining || undefined}
                inert={!refining || undefined}
              >
                <div className={styles.collapsibleInner}>
                  <div className={styles.parsingStatus}>
                    <span className={styles.parsingTrack} aria-hidden="true" />
                    <div className={styles.parsingBar}>
                      <span className={styles.parsingCopy}>{t(($) => $.confirm.refining)}</span>
                      <TextButton onClick={onCancelRefine}>
                        {t(($) => $.confirm.cancelRefine)}
                      </TextButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {isAiDraft && oilAndTotalsSection}

        <FloatingField label={t(($) => $.confirm.titleLabel)}>
          <input
            autoFocus={!isAiDraft}
            value={draft.title}
            maxLength={100}
            disabled={locked}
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
                disabled={locked}
                onClick={() => onChange({ ...draft, mealType: type })}
              >
                {t(($) => $.mealTypes[type])}
              </button>
            ))}
          </div>
        </div>

        {draft.aiNote && (
          <div className={styles.aiNote}>
            <JioIcon active={false} className={styles.aiNoteIcon} />
            <p>
              <strong>{t(($) => $.confirm.note)}</strong> {draft.aiNote}
            </p>
          </div>
        )}

        <div className={styles.itemHeading}>
          <div className={styles.itemHeadingTitle}>
            <h3>{t(($) => $.confirm.items)}</h3>
            <span className={styles.templateCount}>
              {t(($) => $.templates.itemsCount, { count: activeItems.length })}
            </span>
          </div>
          <div className={styles.itemHeadingActions}>
            {isAiDraft && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                width="compact"
                motion="rise"
                className={styles.raisedAction}
                disabled={locked}
                aria-expanded={itemsExpanded}
                onClick={() => setItemsExpanded((open) => !open)}
              >
                {itemsExpanded ? t(($) => $.confirm.collapseItems) : t(($) => $.confirm.editItems)}
              </Button>
            )}
            {itemsExpanded && (
              <Button
                type="button"
                variant="secondary"
                size={isAiDraft ? 'sm' : 'md'}
                width={isAiDraft ? 'compact' : 'default'}
                motion="drop"
                className={styles.raisedAction}
                disabled={locked}
                onClick={() => onChange({ ...draft, items: [...draft.items, newItem()] })}
              >
                <AddIcon />
                {t(($) => $.confirm.addItem)}
              </Button>
            )}
          </div>
        </div>

        {!itemsExpanded && activeItems.length > 0 ? (
          <ul className={styles.compactItemList}>
            {activeItems.map((item) => (
              <IngredientNutritionRow key={item.clientKey} item={item} />
            ))}
          </ul>
        ) : activeItems.length === 0 && draft.items.length === 0 ? (
          <p className={styles.emptyNote}>{t(($) => $.confirm.emptyItems)}</p>
        ) : (
          <ul className={styles.itemList}>
            {draft.items.map((item, index) => {
              const isRemoving = removingKeys.includes(item.clientKey)
              const orderLabel = String(index + 1).padStart(2, '0')
              return (
                <li
                  key={item.clientKey}
                  className={styles.itemSlot}
                  data-removing={isRemoving || undefined}
                  aria-hidden={isRemoving || undefined}
                  inert={isRemoving || undefined}
                >
                  <div className={styles.itemSlotInner}>
                    <div className={styles.itemCard}>
                      <div className={styles.itemPrimary}>
                        <span className={styles.itemOrder} aria-hidden="true">
                          {orderLabel}
                        </span>
                        <FloatingField label={t(($) => $.confirm.name)}>
                          <input
                            value={item.name}
                            maxLength={100}
                            disabled={locked || isRemoving}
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
                          disabled={locked || isRemoving}
                          value={item.estimatedGrams}
                          onValueChange={(value) => updateGrams(index, numeric(value))}
                        />
                        <Button
                          type="button"
                          variant="danger-soft"
                          shape="circle"
                          disabled={locked || isRemoving}
                          aria-label={t(($) => $.confirm.removeItem, { name: item.name || '—' })}
                          onClick={() => removeItem(item.clientKey)}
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
                          disabled={locked || isRemoving}
                          value={item.caloriesKcal}
                          onValueChange={(value) =>
                            updateItem(index, { caloriesKcal: numeric(value) })
                          }
                        />
                        <NumberField
                          picker={false}
                          label={t(($) => $.confirm.protein)}
                          unit={t(($) => $.units.g)}
                          min={0}
                          max={2000}
                          step={0.1}
                          disabled={locked || isRemoving}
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
                          disabled={locked || isRemoving}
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
                          disabled={locked || isRemoving}
                          value={item.fatG}
                          onValueChange={(value) => updateItem(index, { fatG: numeric(value) })}
                        />
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {!isAiDraft && oilAndTotalsSection}

        <FloatingField label={t(($) => $.confirm.notes)}>
          <input
            value={draft.notes}
            maxLength={500}
            disabled={locked}
            placeholder={t(($) => $.confirm.notesPlaceholder)}
            onChange={(event) => onChange({ ...draft, notes: event.target.value })}
          />
        </FloatingField>

        {!draft.id && (
          <>
            <Checkbox
              className={styles.favoriteCheck}
              checked={draft.saveAsTemplate}
              disabled={locked}
              onChange={(event) => {
                const checked = event.currentTarget.checked
                onChange({ ...draft, saveAsTemplate: checked })
                if (checked) {
                  requestAnimationFrame(() => templateInputRef.current?.focus())
                }
              }}
            >
              {t(($) => $.confirm.saveAsTemplate)}
            </Checkbox>

            <div
              className={styles.collapsibleSlot}
              data-open={draft.saveAsTemplate ? 'true' : undefined}
              aria-hidden={!draft.saveAsTemplate || undefined}
              inert={!draft.saveAsTemplate || undefined}
            >
              <div className={styles.collapsibleInner}>
                <div className={styles.templateNameSlot}>
                  <FloatingField label={t(($) => $.confirm.templateName)}>
                    <input
                      ref={templateInputRef}
                      value={draft.templateName}
                      maxLength={100}
                      disabled={locked || !draft.saveAsTemplate}
                      placeholder={t(($) => $.confirm.templateNamePlaceholder)}
                      onChange={(event) => onChange({ ...draft, templateName: event.target.value })}
                    />
                  </FloatingField>
                </div>
              </div>
            </div>
          </>
        )}

        {error && (
          <p className={styles.composerError} role="alert">
            {error}
          </p>
        )}

        <div className={styles.confirmActions}>
          <Button
            type="button"
            variant="secondary"
            width="auto"
            motion="rise"
            className={styles.raisedAction}
            disabled={saving}
            onClick={onCancel}
          >
            {t(($) => $.confirm.cancel)}
          </Button>
          <LoadingButton
            type="button"
            width="auto"
            busy={saving}
            busyLabel={t(($) => $.confirm.saving)}
            disabled={locked}
            onClick={save}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.confirm.save)} />
          </LoadingButton>
        </div>
      </div>
    </section>
  )
}
