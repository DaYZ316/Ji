import assert from 'node:assert/strict'
import { test } from 'node:test'
import localeEn from '../src/pages/training/locales/jio.en.ts'
import localeZh from '../src/pages/training/locales/jio.zh-CN.ts'
import { describeTool } from '../src/pages/training/toolDetails.ts'

function createTranslator(locale) {
  return (selector, options) => {
    const path = selector
      .toString()
      .replace(/^[^=]+=>\s*\$\./, '')
      .trim()
    let value = locale
    for (const key of path.split('.')) {
      value = value?.[key]
    }
    if (typeof value !== 'string' && path) {
      const count = options?.count
      const suffix = count === 1 ? '_one' : '_other'
      const candidatePath = `${path}${suffix}`
      let candidate = locale
      for (const key of candidatePath.split('.')) {
        candidate = candidate?.[key]
      }
      if (typeof candidate !== 'string' && suffix === '_one') {
        candidate = locale
        for (const key of `${path}_other`.split('.')) {
          candidate = candidate?.[key]
        }
      }
      if (typeof candidate === 'string') value = candidate
    }
    if (typeof value !== 'string' || !options) return value
    return value.replace(/\{\{(\w+)\}\}/g, (_, key) => String(options[key] ?? ''))
  }
}

const translate = createTranslator(localeZh)
const translateEn = createTranslator(localeEn)

test('describeTool formats exercise search query, muscle filter, count, and result names', () => {
  const display = describeTool(
    {
      id: 't1',
      operationId: 'op1',
      name: 'exercise_search',
      state: 'SUCCEEDED',
      arguments: { query: '卧推', muscle: 'CHEST' },
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: { totalElements: 5, items: ['平板杠铃卧推', '上斜哑铃卧推'] },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(display.label, '搜索动作')
  assert.equal(display.subject, '「卧推」 · 胸部')
  assert.equal(display.badge, '找到 5 个')
  assert.deepEqual(display.items, ['平板杠铃卧推', '上斜哑铃卧推'])
  assert.equal(display.itemsTotal, 5)
})

test('describeTool formats plan creation, weekly plan apply, profile update, and memory creation', () => {
  const plan = describeTool(
    {
      id: 't2',
      operationId: 'op1',
      name: 'plan_create',
      state: 'SUCCEEDED',
      arguments: { name: '胸背超级组', exerciseCount: 2, notes: '组间休息 90 秒' },
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: { name: '胸背超级组', exerciseCount: 2, exercises: ['杠铃卧推', '引体向上'] },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(plan.label, '创建训练计划')
  assert.equal(plan.subject, '胸背超级组')
  assert.equal(plan.badge, '2 个动作')
  assert.deepEqual(plan.items, ['杠铃卧推', '引体向上'])
  assert.equal(plan.itemsTotal, 2)
  assert.equal(plan.note, '组间休息 90 秒')

  const weekly = describeTool(
    {
      id: 't3',
      operationId: 'op1',
      name: 'weekly_plan_apply',
      state: 'SUCCEEDED',
      arguments: { name: '四天分化', trainingDays: 4 },
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: { name: '四天分化', plannedTrainingDays: 4, planNames: ['推日', '拉日'] },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(weekly.subject, '四天分化')
  assert.equal(weekly.badge, '4 个训练日')
  assert.deepEqual(weekly.items, ['推日', '拉日'])

  const profile = describeTool(
    {
      id: 't4',
      operationId: 'op1',
      name: 'profile_update',
      state: 'SUCCEEDED',
      arguments: { field: 'trainingGoal', value: '增肌' },
      preview: null,
      result: { status: 'SUCCEEDED', data: { updated: true } },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(profile.subject, '训练目标 → 增肌')

  const memory = describeTool(
    {
      id: 't5',
      operationId: 'op1',
      name: 'memory_create',
      state: 'SUCCEEDED',
      arguments: { content: '右肩避免大重量过头推举' },
      preview: null,
      result: { status: 'SUCCEEDED' },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(memory.detailText, '「右肩避免大重量过头推举」')
})

test('describeTool parses research advice claims with safe URLs, failures, and legacy minimal records', () => {
  const advice = describeTool(
    {
      id: 't6',
      operationId: 'op1',
      name: 'research_advice',
      state: 'SUCCEEDED',
      arguments: null,
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: {
          claims: [
            {
              claim: '每周 10–20 组适合肌肥大训练',
              applicability: '健康成人',
              sources: [
                {
                  title: 'ACSM 2009',
                  url: 'https://pubmed.ncbi.nlm.nih.gov/19204579/',
                  excerpt: 'Moderate loading promotes hypertrophy.',
                  author: 'ACSM',
                  publishedDate: '2009-03',
                },
                { title: 'Unsafe', url: 'javascript:alert(1)' },
              ],
            },
          ],
        },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(advice.badge, '1 条依据')
  assert.equal(advice.claims?.length, 1)
  assert.equal(advice.claims?.[0].sources[0].url, 'https://pubmed.ncbi.nlm.nih.gov/19204579/')
  assert.equal(advice.claims?.[0].sources[0].host, 'pubmed.ncbi.nlm.nih.gov')
  assert.equal(
    advice.claims?.[0].sources[0].faviconUrl,
    'https://pubmed.ncbi.nlm.nih.gov/favicon.ico',
  )
  assert.equal(advice.claims?.[0].sources[0].snippet, 'Moderate loading promotes hypertrophy.')
  assert.equal(advice.claims?.[0].sources[0].meta, 'ACSM · 2009-03')
  assert.equal(advice.claims?.[0].sources[1].url, undefined)

  const search = describeTool(
    {
      id: 't6b',
      operationId: 'op1',
      name: 'research_search',
      state: 'SUCCEEDED',
      arguments: { topic: 'LOAD_SETS_REPS', muscle: 'BACK' },
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: {
          count: 1,
          sources: [
            {
              title: 'Hypertrophy Meta-Analysis',
              url: 'https://www.strongerbyscience.com/hypertrophy-training-volume/',
              summary: '10-20 weekly sets optimize back hypertrophy.',
            },
          ],
        },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(search.subject, '负荷与组次数 · 背部')
  assert.equal(search.badge, '1 篇资料')
  assert.equal(search.sources?.length, 1)
  assert.equal(search.sources?.[0].host, 'strongerbyscience.com')
  assert.equal(search.sources?.[0].faviconUrl, 'https://www.strongerbyscience.com/favicon.ico')
  assert.equal(search.sources?.[0].snippet, '10-20 weekly sets optimize back hypertrophy.')

  const failed = describeTool(
    {
      id: 't7',
      operationId: 'op1',
      name: 'plan_create',
      state: 'FAILED',
      arguments: { name: '推拉腿', exerciseCount: 5 },
      preview: null,
      result: { status: 'FAILED', message: '计划数量已达上限' },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(failed.label, '创建训练计划')
  assert.equal(failed.subject, '推拉腿')
  assert.equal(failed.errorMessage, '计划数量已达上限')
  assert.equal(failed.badge, undefined)
  assert.equal(failed.detailText, undefined)

  const legacy = describeTool(
    {
      id: 't8',
      operationId: 'op1',
      name: 'workout_history',
      state: 'SUCCEEDED',
      arguments: null,
      preview: null,
      result: { status: 'SUCCEEDED' },
      revision: 1,
      createdAt: '2026-12-05T00:00:00Z',
    },
    translate,
  )
  assert.equal(legacy.label, '查询训练历史')
  assert.equal(legacy.detailText, undefined)
})

test('describeTool uses English quotes and list separators under English locale', () => {
  const search = describeTool(
    {
      id: 't9',
      operationId: 'op1',
      name: 'exercise_search',
      state: 'SUCCEEDED',
      arguments: { query: 'Face Pull', muscle: 'CHEST' },
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: { totalElements: 1, items: ['Face Pull'] },
      },
      revision: 1,
      createdAt: '2026-12-08T00:00:00Z',
    },
    translateEn,
  )
  assert.equal(search.label, 'Search exercises')
  assert.equal(search.subject, '"Face Pull" · Chest')
  assert.equal(search.badge, '1 found')

  const profile = describeTool(
    {
      id: 't10',
      operationId: 'op1',
      name: 'profile_get',
      state: 'SUCCEEDED',
      arguments: null,
      preview: null,
      result: {
        status: 'SUCCEEDED',
        data: { filledFields: ['trainingGoal', 'heightCm'] },
      },
      revision: 1,
      createdAt: '2026-12-08T00:00:00Z',
    },
    translateEn,
  )
  assert.equal(profile.detailText, 'Loaded Training goal, Height (cm)')

  const memory = describeTool(
    {
      id: 't11',
      operationId: 'op1',
      name: 'memory_create',
      state: 'SUCCEEDED',
      arguments: { content: 'Avoid heavy overhead pressing' },
      preview: null,
      result: { status: 'SUCCEEDED' },
      revision: 1,
      createdAt: '2026-12-08T00:00:00Z',
    },
    translateEn,
  )
  assert.equal(memory.detailText, '"Avoid heavy overhead pressing"')
})
