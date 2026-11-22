import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

import {
  rebaseItem,
  recalculateOil,
  sumItems,
  withOilLevel,
} from '../src/shared/nutrition/oilMath.ts'
import { emptyDraft, parsedDraft } from '../src/pages/nutrition/draft.ts'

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
