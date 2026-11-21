import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildAreaPath,
  buildE1rmTrendLayout,
  buildMuscleDistributionLayout,
  buildSmoothLinePath,
  calculateEpleyE1rm,
  computeYAxisRange,
  formatMetricValue,
  formatShortDate,
} from '../src/shared/training/e1rm.ts'

test('calculateEpleyE1rm handles edge cases and rounds to one decimal place', () => {
  assert.equal(calculateEpleyE1rm(0, 5), null)
  assert.equal(calculateEpleyE1rm(-80, 5), null)
  assert.equal(calculateEpleyE1rm(80, 0), null)
  assert.equal(calculateEpleyE1rm(80, -3), null)
  assert.equal(calculateEpleyE1rm(80, 0.5), null)
  assert.equal(calculateEpleyE1rm(Number.NaN, 5), null)
  assert.equal(calculateEpleyE1rm(80, Number.NaN), null)
  assert.equal(calculateEpleyE1rm(Number.POSITIVE_INFINITY, 5), null)
  assert.equal(calculateEpleyE1rm(80, Number.POSITIVE_INFINITY), null)

  assert.equal(calculateEpleyE1rm(100, 1), 103.3)
  assert.equal(calculateEpleyE1rm(100, 30), 200)
  assert.equal(calculateEpleyE1rm(90, 10), 120)
  assert.equal(calculateEpleyE1rm(80, 8), 101.3)
  assert.equal(calculateEpleyE1rm(62.5, 5), 72.9)

  // Exact HALF_UP parity on .x5 ties (IEEE-754 float drift regression)
  assert.equal(calculateEpleyE1rm(55.5, 19), 90.7)
  assert.equal(calculateEpleyE1rm(103.5, 19), 169.1)
  assert.equal(calculateEpleyE1rm(118.5, 19), 193.6)
  assert.equal(calculateEpleyE1rm(199.5, 19), 325.9)
})

test('formatShortDate and formatMetricValue stay deterministic across timezones', () => {
  assert.equal(formatShortDate('2026-11-21'), '11/21')
  assert.equal(formatShortDate('2026-01-05T23:55:00Z'), '01/05')
  assert.equal(formatMetricValue(100), '100')
  assert.equal(formatMetricValue(101.34), '101.3')
  assert.equal(formatMetricValue(72.95), '73')
})

test('computeYAxisRange handles empty, zero-flat, positive-flat, and ascending series', () => {
  const emptyRange = computeYAxisRange([])
  assert.ok(emptyRange.max > emptyRange.min)
  assert.ok(emptyRange.ticks.length >= 2)

  const zeroFlat = computeYAxisRange([0, 0])
  assert.equal(zeroFlat.min, 0)
  assert.ok(zeroFlat.max > 0)

  const positiveFlat = computeYAxisRange([80, 80, 80])
  assert.ok(positiveFlat.min >= 0)
  assert.ok(positiveFlat.min < 80)
  assert.ok(positiveFlat.max > 80)

  const ascending = computeYAxisRange([72.5, 84.2, 96.8])
  assert.ok(ascending.min <= 72.5)
  assert.ok(ascending.max >= 96.8)
  for (let i = 1; i < ascending.ticks.length; i++) {
    assert.ok(ascending.ticks[i] > ascending.ticks[i - 1])
  }

  const tinySpan = computeYAxisRange([10.01, 10.04])
  assert.ok(tinySpan.min < tinySpan.max)
  assert.ok(tinySpan.min <= 10.01)
  assert.ok(tinySpan.max >= 10.04)
  assert.ok(tinySpan.ticks.length >= 2)
  assert.equal(new Set(tinySpan.ticks).size, tinySpan.ticks.length)
  for (let i = 1; i < tinySpan.ticks.length; i++) {
    assert.ok(tinySpan.ticks[i] > tinySpan.ticks[i - 1])
  }

  const duplicateTickRegression = computeYAxisRange([10.01, 10.09])
  assert.ok(duplicateTickRegression.min < duplicateTickRegression.max)
  assert.ok(duplicateTickRegression.min <= 10.01)
  assert.ok(duplicateTickRegression.max >= 10.09)
  assert.ok(duplicateTickRegression.ticks.length >= 2)
  assert.equal(new Set(duplicateTickRegression.ticks).size, duplicateTickRegression.ticks.length)
  for (let i = 1; i < duplicateTickRegression.ticks.length; i++) {
    assert.ok(duplicateTickRegression.ticks[i] > duplicateTickRegression.ticks[i - 1])
  }
})

test('buildE1rmTrendLayout handles empty, invalid, single-point, flat, and multi-point data', () => {
  const empty = buildE1rmTrendLayout([])
  assert.deepEqual(empty.points, [])
  assert.equal(empty.linePath, '')
  assert.equal(empty.areaPath, '')
  assert.equal(empty.latest, null)
  assert.equal(empty.peak, null)

  const onlyInvalid = buildE1rmTrendLayout([
    { date: '2026-11-01', e1rm: Number.NaN },
    { date: '2026-11-02', e1rm: -10 },
  ])
  assert.deepEqual(onlyInvalid.points, [])

  const single = buildE1rmTrendLayout([{ date: '2026-11-10', e1rm: 100, weight: 80, reps: 8 }])
  assert.equal(single.points.length, 1)
  assert.equal(single.points[0].x, 334)
  assert.equal(single.points[0].dateLabel, '11/10')
  assert.ok(single.linePath.startsWith('M 334 '))
  assert.equal(single.areaPath, '')
  assert.equal(single.latest?.e1rm, 100)
  assert.equal(single.peak?.e1rm, 100)

  const flat = buildE1rmTrendLayout([
    { date: '2026-11-01', e1rm: 85 },
    { date: '2026-11-08', e1rm: 85 },
    { date: '2026-11-15', e1rm: 85 },
  ])
  assert.equal(flat.points.length, 3)
  assert.equal(flat.points[0].y, flat.points[1].y)
  assert.equal(flat.points[1].y, flat.points[2].y)
  assert.ok(flat.areaPath.endsWith(' Z'))

  const multi = buildE1rmTrendLayout([
    { date: '2026-10-01', e1rm: 80 },
    { date: '2026-10-08', e1rm: 85 },
    { date: '2026-10-15', e1rm: 82.5 },
    { date: '2026-10-22', e1rm: 95 },
    { date: '2026-10-29', e1rm: 92 },
    { date: '2026-11-05', e1rm: 94 },
  ])
  assert.equal(multi.points.length, 6)
  assert.equal(multi.latest?.date, '2026-11-05')
  assert.equal(multi.latest?.e1rm, 94)
  assert.equal(multi.peak?.date, '2026-10-22')
  assert.equal(multi.peak?.e1rm, 95)
  assert.ok(multi.peak.y < multi.points[0].y)
  assert.ok(multi.xLabels.length <= 5)
  assert.equal(multi.xLabels[0].label, '10/01')
  assert.equal(multi.xLabels[multi.xLabels.length - 1].label, '11/05')

  for (let i = 1; i < multi.points.length; i++) {
    assert.ok(multi.points[i].x > multi.points[i - 1].x)
  }
  for (const point of multi.points) {
    assert.ok(point.x >= multi.padding.left && point.x <= multi.width - multi.padding.right)
    assert.ok(point.y >= multi.padding.top && point.y <= multi.height - multi.padding.bottom)
  }

  const unsorted = buildE1rmTrendLayout([
    { date: '2026-11-15', e1rm: 105 },
    { date: '2026-11-01', e1rm: 95 },
    { date: '2026-11-08', e1rm: 100 },
    { date: '2026-11-08', e1rm: 102 },
  ])
  assert.deepEqual(
    unsorted.points.map((point) => point.date),
    ['2026-11-01', '2026-11-08', '2026-11-08', '2026-11-15'],
  )
  assert.deepEqual(
    unsorted.points.map((point) => point.e1rm),
    [95, 100, 102, 105],
  )
  assert.equal(unsorted.latest?.date, '2026-11-15')
  assert.equal(unsorted.latest?.e1rm, 105)
  assert.deepEqual(
    unsorted.xLabels.map((label) => label.label),
    ['11/01', '11/08', '11/08', '11/15'],
  )

  const tinyLayout = buildE1rmTrendLayout([
    { date: '2026-11-01', e1rm: 10.01 },
    { date: '2026-11-08', e1rm: 10.04 },
  ])
  assert.ok(tinyLayout.minValue < tinyLayout.maxValue)
  assert.ok(tinyLayout.yTicks.length >= 2)
  assert.equal(new Set(tinyLayout.yTicks.map((tick) => tick.value)).size, tinyLayout.yTicks.length)
  for (const point of tinyLayout.points) {
    assert.ok(
      point.y >= tinyLayout.padding.top && point.y <= tinyLayout.height - tinyLayout.padding.bottom,
    )
  }
})

test('buildSmoothLinePath and buildAreaPath produce valid SVG geometry without overshooting flat runs', () => {
  assert.equal(buildSmoothLinePath([]), '')
  assert.equal(buildAreaPath([], '', 200), '')

  const coords = [
    { x: 50, y: 150 },
    { x: 150, y: 80 },
    { x: 250, y: 80 },
    { x: 350, y: 60 },
  ]
  const line = buildSmoothLinePath(coords)
  assert.ok(line.startsWith('M 50 150 C '))
  assert.ok(!line.includes('NaN'))

  const area = buildAreaPath(coords, line, 186)
  assert.equal(area, `${line} L 350 186 L 50 186 Z`)
})

test('buildMuscleDistributionLayout sorts by primary sets descending and scales bar widths cleanly', () => {
  const empty = buildMuscleDistributionLayout([
    { key: 'CALVES', label: '小腿', primarySets: 0, secondarySets: 0 },
  ])
  assert.deepEqual(empty.rows, [])
  assert.equal(empty.totalSets, 0)

  const layout = buildMuscleDistributionLayout([
    { key: 'TRICEPS', label: '肱三头肌', primarySets: 4, secondarySets: 6 },
    { key: 'CHEST', label: '胸部', primarySets: 12, secondarySets: 2 },
    { key: 'SHOULDERS', label: '肩部', primarySets: 8, secondarySets: 4 },
    { key: 'BICEPS', label: '肱二头肌', primarySets: 0, secondarySets: 0 },
  ])

  assert.deepEqual(
    layout.rows.map((row) => row.key),
    ['CHEST', 'SHOULDERS', 'TRICEPS'],
  )
  assert.equal(layout.maxRowSets, 14)
  assert.equal(layout.totalPrimarySets, 24)
  assert.equal(layout.totalSecondarySets, 12)
  assert.equal(layout.totalSets, 36)

  const top = layout.rows[0]
  assert.equal(Math.round(top.barPrimaryWidth + top.barSecondaryWidth), 100)
  for (const row of layout.rows) {
    assert.ok(row.barPrimaryWidth >= 0 && row.barPrimaryWidth <= 100)
    assert.ok(row.barSecondaryWidth >= 0 && row.barSecondaryWidth <= 100)
    assert.ok(row.barPrimaryWidth + row.barSecondaryWidth <= 100.01)
  }
})
