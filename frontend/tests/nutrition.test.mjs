import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

import {
  rebaseItem,
  recalculateOil,
  sumItems,
  withOilLevel,
} from '../src/shared/nutrition/oilMath.ts'
import {
  applyRefinedMeal,
  draftInput,
  emptyDraft,
  parsedDraft,
  toRefineInput,
} from '../src/pages/nutrition/draft.ts'
import { buildWeightTrendLayout, weightDeltaText } from '../src/shared/nutrition/weightTrend.ts'

test('oil levels recalculate fat and calories without drift when switching back', () => {
  const base = { baseCaloriesKcal: 520, baseFatG: 20, proteinG: 30, carbsG: 50 }
  assert.deepEqual(recalculateOil(base, 'NORMAL'), { caloriesKcal: 520, fatG: 20 })
  const light = recalculateOil(base, 'LIGHT')
  assert.deepEqual(light, { caloriesKcal: 493, fatG: 17 })
  const heavy = recalculateOil(base, 'HEAVY')
  assert.deepEqual(heavy, { caloriesKcal: 556, fatG: 24 })
  const roundTrip = recalculateOil({ ...base, ...heavy }, 'NORMAL')
  assert.deepEqual(roundTrip, { caloriesKcal: 520, fatG: 20 })
})

test('switching a whole meal keeps nutrition and restores the baseline', () => {
  const items = [
    {
      name: 'rice',
      estimatedGrams: 200,
      portionLabel: null,
      caloriesKcal: 232,
      proteinG: 5,
      carbsG: 51,
      fatG: 1,
      baseCaloriesKcal: 232,
      baseFatG: 1,
    },
    {
      name: 'stir-fry',
      estimatedGrams: 250,
      portionLabel: null,
      caloriesKcal: 420,
      proteinG: 22,
      carbsG: 18,
      fatG: 28,
      baseCaloriesKcal: 420,
      baseFatG: 28,
    },
  ]
  const light = withOilLevel(items, 'LIGHT')
  assert.equal(light[1].fatG, 23.8)
  assert.equal(withOilLevel(light, 'NORMAL')[1].fatG, 28)
  assert.deepEqual(sumItems(withOilLevel(items, 'NORMAL')), {
    caloriesKcal: 652,
    proteinG: 27,
    carbsG: 69,
    fatG: 29,
  })
})

test('manual fat and calorie edits rebase so the current level still shows them', () => {
  const item = {
    name: 'takeout',
    estimatedGrams: 300,
    portionLabel: null,
    caloriesKcal: 640,
    proteinG: 25,
    carbsG: 60,
    fatG: 32,
    baseCaloriesKcal: 560,
    baseFatG: 24,
  }
  const rebased = rebaseItem(item, 'HEAVY')
  assert.deepEqual(recalculateOil(rebased, 'HEAVY'), { caloriesKcal: 640, fatG: 32 })
  assert.deepEqual(recalculateOil(rebased, 'NORMAL'), { caloriesKcal: 592, fatG: 26.7 })
})

mock.module('react-i18next', {
  namedExports: {
    useTranslation: () => ({
      t: (selector) =>
        selector({
          navigation: { home: 'home', nutrition: 'nutrition', progress: 'progress' },
          title: 'training',
        }),
    }),
  },
})

test('primary navigation exposes four entries with nutrition and progress', async () => {
  const { useAppNavigation } = await import('../src/shared/layout/appNavigation.ts')
  const links = useAppNavigation()
  assert.deepEqual(
    links.map((link) => link.path),
    ['/home', '/training', '/nutrition', '/progress'],
  )
  assert.deepEqual(
    links.map((link) => link.icon),
    ['home', 'training', 'nutrition', 'progress'],
  )
})

test('parsedDraft applies initial oil level around baseline and assigns client keys', () => {
  const lightDraft = parsedDraft(
    {
      title: '清炒西兰花配鸡胸',
      mealType: 'LUNCH',
      oilLevel: 'LIGHT',
      confidence: 'HIGH',
      items: [
        {
          name: '鸡胸肉',
          estimatedGrams: 150,
          portionLabel: '1 份',
          caloriesKcal: 520,
          proteinG: 35,
          carbsG: 10,
          fatG: 20,
        },
        {
          name: '米饭',
          estimatedGrams: 150,
          portionLabel: '1 小碗',
          caloriesKcal: 174,
          proteinG: 4,
          carbsG: 39,
          fatG: 0.4,
        },
      ],
      note: '少油估算',
    },
    '2026-11-22',
  )
  assert.equal(lightDraft.items.length, 2)
  assert.equal(lightDraft.items[0].fatG, 17)
  assert.equal(lightDraft.items[0].caloriesKcal, 493)
  assert.equal(lightDraft.items[0].baseFatG, 20)
  assert.equal(lightDraft.items[0].baseCaloriesKcal, 520)
  const restored = withOilLevel(lightDraft.items, 'NORMAL')
  assert.equal(restored[0].caloriesKcal, 520)
  assert.equal(restored[0].fatG, 20)
  assert.ok(lightDraft.items[0].clientKey)
  assert.notEqual(lightDraft.items[0].clientKey, lightDraft.items[1].clientKey)

  const heavyDraft = parsedDraft(
    {
      title: '外卖炒粉',
      mealType: 'DINNER',
      oilLevel: 'HEAVY',
      confidence: 'MEDIUM',
      items: [
        {
          name: '炒粉',
          estimatedGrams: 350,
          portionLabel: '1 份',
          caloriesKcal: 520,
          proteinG: 14,
          carbsG: 65,
          fatG: 20,
        },
      ],
      note: '',
    },
    '2026-11-22',
  )
  assert.equal(heavyDraft.items[0].fatG, 24)
  assert.equal(heavyDraft.items[0].caloriesKcal, 556)
})

test('emptyDraft starts with one editable item holding a unique clientKey', () => {
  const first = emptyDraft('2026-11-22')
  const second = emptyDraft('2026-11-22')
  assert.equal(first.items.length, 1)
  assert.ok(first.items[0].clientKey)
  assert.ok(second.items[0].clientKey)
  assert.notEqual(first.items[0].clientKey, second.items[0].clientKey)
})

test('parsedDraft builds fallback description and preserves preview image without persisting it', () => {
  const draft = parsedDraft(
    {
      title: '牛肉饭',
      mealType: 'DINNER',
      oilLevel: 'NORMAL',
      confidence: 'HIGH',
      items: [
        {
          name: '白米饭',
          estimatedGrams: 200,
          portionLabel: '1 碗',
          caloriesKcal: 232,
          proteinG: 5,
          carbsG: 51,
          fatG: 0.6,
        },
      ],
      note: '',
    },
    '2026-11-24',
    {
      source: 'AI_IMAGE',
      previewImageDataUrl: 'data:image/jpeg;base64,AAAA',
    },
  )
  assert.equal(draft.aiDescription, '牛肉饭，包含 白米饭（1 碗）')
  assert.equal(draft.syncedDescription, draft.aiDescription)
  assert.equal(draft.previewImageDataUrl, 'data:image/jpeg;base64,AAAA')

  const edited = { ...draft, aiDescription: '半碗白米饭配牛肉' }
  const payload = draftInput(edited)
  assert.equal(payload.rawInputSnapshot, '半碗白米饭配牛肉')
  assert.equal(JSON.stringify(payload).includes('data:image/'), false)
})

test('toRefineInput sends restaurant baseline and applyRefinedMeal caps memory-only history at 6 turns', () => {
  let draft = parsedDraft(
    {
      title: '番茄炒蛋盖饭',
      description: '一碗米饭配番茄炒蛋',
      mealType: 'LUNCH',
      oilLevel: 'LIGHT',
      confidence: 'MEDIUM',
      items: [
        {
          name: '番茄炒蛋',
          estimatedGrams: 250,
          portionLabel: '1 份',
          caloriesKcal: 520,
          proteinG: 20,
          carbsG: 16,
          fatG: 20,
        },
      ],
      note: '',
    },
    '2026-11-24',
    { source: 'AI_IMAGE', previewImageDataUrl: 'data:image/jpeg;base64,BBBB' },
  )
  assert.equal(draft.items[0].fatG, 17)
  const refineReq = toRefineInput(draft, '米饭少一点', 'Asia/Shanghai')
  // Baseline values (520 kcal / 20g fat) must be sent instead of LIGHT-adjusted (493 kcal / 17g fat).
  assert.equal(refineReq.currentItems[0].caloriesKcal, 520)
  assert.equal(refineReq.currentItems[0].fatG, 20)

  for (let i = 1; i <= 7; i++) {
    draft = applyRefinedMeal(
      draft,
      {
        title: `番茄炒蛋盖饭 v${i}`,
        description: `更新描述 ${i}`,
        mealType: 'LUNCH',
        oilLevel: 'LIGHT',
        confidence: 'HIGH',
        items: [
          {
            name: '番茄炒蛋',
            estimatedGrams: 200,
            portionLabel: '1 份',
            caloriesKcal: 400,
            proteinG: 18,
            carbsG: 12,
            fatG: 16,
          },
        ],
        note: '已更新',
        changeSummary: `第 ${i} 次调整`,
      },
      `指令 ${i}`,
    )
  }
  assert.equal(draft.refineHistory.length, 6)
  assert.equal(draft.refineHistory[0].instruction, '指令 2')
  assert.equal(draft.refineHistory[5].instruction, '指令 7')
  assert.equal(draft.previewImageDataUrl, 'data:image/jpeg;base64,BBBB')
  assert.equal(draft.items[0].fatG, 13.6)
})

test('weight trend layout handles an empty series without collapsing', () => {
  const layout = buildWeightTrendLayout([])
  assert.deepEqual(layout.points, [])
  assert.equal(layout.rawPath, '')
  assert.equal(layout.trendPath, '')
  assert.equal(layout.areaPath, '')
  assert.equal(layout.latest, null)
})

test('weight trend layout centers a single point and keeps a readable Y axis', () => {
  const layout = buildWeightTrendLayout([{ date: '2026-11-20', weightKg: 68.4 }])
  assert.equal(layout.points.length, 1)
  const point = layout.points[0]
  const plotCenter =
    layout.padding.left + (layout.width - layout.padding.left - layout.padding.right) / 2
  assert.ok(Math.abs(point.x - plotCenter) < 1)
  assert.ok(layout.rawPath.startsWith('M'))
  assert.ok(layout.trendPath.startsWith('M'))
  assert.equal(layout.areaPath, '')
  assert.ok(layout.yTicks.length >= 2)
  assert.ok(layout.maxValue > layout.minValue)
  assert.equal(layout.latest, point)
  assert.equal(point.trendWeightKg, 68.4)
})

test('weight trend layout draws two points as a straight trend with an area', () => {
  const layout = buildWeightTrendLayout([
    { date: '2026-11-19', weightKg: 69, trendWeightKg: 69 },
    { date: '2026-11-20', weightKg: 68.4, trendWeightKg: 68.8 },
  ])
  assert.equal(layout.points.length, 2)
  assert.ok(layout.points[0].x < layout.points[1].x)
  assert.ok(!layout.trendPath.includes('C'))
  assert.ok(layout.areaPath.length > 0)
  assert.equal(layout.latest.date, '2026-11-20')
})

test('weight trend layout sorts dates, filters invalid weights and spans raw plus trend values', () => {
  const layout = buildWeightTrendLayout([
    { date: '2026-11-21', weightKg: 67.9, trendWeightKg: 68.3 },
    { date: '2026-11-19', weightKg: 70.2, trendWeightKg: 70.2 },
    { date: '2026-11-20', weightKg: Number.NaN, trendWeightKg: 69 },
    { date: '2026-11-22', weightKg: 68.1, trendWeightKg: 68.2, notes: '晨起空腹' },
  ])
  assert.deepEqual(
    layout.points.map((point) => point.date),
    ['2026-11-19', '2026-11-21', '2026-11-22'],
  )
  for (let i = 1; i < layout.points.length; i++) {
    assert.ok(layout.points[i].x > layout.points[i - 1].x)
  }
  assert.ok(layout.trendPath.includes('C'))
  assert.ok(layout.rawPath.includes('L'))
  assert.ok(layout.minValue <= 67.9)
  assert.ok(layout.maxValue >= 70.2)
  assert.equal(layout.latest.notes, '晨起空腹')
  assert.ok(layout.xLabels.length >= 2)
})

test('weight trend layout spaces points by real calendar days, not by index', () => {
  const layout = buildWeightTrendLayout([
    { date: '2026-11-01', weightKg: 70 },
    { date: '2026-11-21', weightKg: 68 },
    { date: '2026-11-22', weightKg: 68.1 },
  ])
  const [first, second, third] = layout.points
  const plotWidth = layout.width - layout.padding.left - layout.padding.right
  assert.ok(Math.abs(first.x - layout.padding.left) < 0.01)
  // 20 of 21 days: the long gap must occupy ~95% of the plot, the 1-day gap ~5%.
  assert.ok(Math.abs(second.x - (layout.padding.left + (20 / 21) * plotWidth)) < 0.01)
  assert.ok(Math.abs(third.x - (layout.width - layout.padding.right)) < 0.01)
  assert.ok(third.x - second.x < second.x - first.x)
})

test('weight trend layout skips weightless measurement-only entries without collapsing', () => {
  const layout = buildWeightTrendLayout([
    { date: '2026-11-18', weightKg: 70.0, trendWeightKg: 70.0 },
    { date: '2026-11-19', weightKg: null, trendWeightKg: null, notes: '仅量围度' },
    { date: '2026-11-20', weightKg: 69.5, trendWeightKg: 69.9 },
  ])
  assert.deepEqual(
    layout.points.map((point) => point.date),
    ['2026-11-18', '2026-11-20'],
  )
  assert.equal(layout.latest?.date, '2026-11-20')
})

test('weight delta text keeps an explicit sign against the trend', () => {
  assert.equal(weightDeltaText(69.2, 68.7), '+0.5')
  assert.equal(weightDeltaText(68.2, 68.7), '-0.5')
  assert.equal(weightDeltaText(68.7, 68.7), '±0')
})
