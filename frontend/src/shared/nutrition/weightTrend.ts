import {
  buildAreaPath,
  buildSmoothLinePath,
  computeYAxisRange,
  formatMetricValue,
  formatShortDate,
} from '@/shared/training/e1rm'

export type WeightTrendInputPoint = {
  date: string
  weightKg: number | null
  trendWeightKg?: number | null
  notes?: string | null
}

export type WeightChartPoint = {
  index: number
  date: string
  dateLabel: string
  weightKg: number
  trendWeightKg: number
  notes: string | null
  x: number
  rawY: number
  trendY: number
}

export type WeightTrendTick = { value: number; y: number; label: string }
export type WeightTrendAxisLabel = { index: number; x: number; label: string }
export type WeightTrendPadding = { top: number; right: number; bottom: number; left: number }

export type WeightTrendLayout = {
  width: number
  height: number
  padding: WeightTrendPadding
  points: WeightChartPoint[]
  rawPath: string
  trendPath: string
  areaPath: string
  yTicks: WeightTrendTick[]
  xLabels: WeightTrendAxisLabel[]
  minValue: number
  maxValue: number
  latest: WeightChartPoint | null
}

const DEFAULT_WIDTH = 640
const DEFAULT_HEIGHT = 240
const DEFAULT_PADDING: WeightTrendPadding = { top: 20, right: 20, bottom: 34, left: 48 }

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Light binomial smoothing for plotted trend coordinates when many points are present.
 * Backend EMA values are quantized to 0.1 kg, which causes visible stair-steps in dense charts;
 * iterative [0.25, 0.5, 0.25] passes remove quantization plateaus while preserving endpoints and monotonicity.
 */
function smoothPlottedTrend(values: readonly number[]): number[] {
  if (values.length < 4) return [...values]
  const passes = values.length >= 16 ? 4 : values.length >= 8 ? 2 : 1
  let current = [...values]
  for (let pass = 0; pass < passes; pass++) {
    const next = [...current]
    for (let i = 1; i < current.length - 1; i++) {
      next[i] = 0.25 * current[i - 1] + 0.5 * current[i] + 0.25 * current[i + 1]
    }
    current = next
  }
  return current
}

function selectAxisIndices(count: number, maxLabels = 5): number[] {
  if (count <= 0) return []
  if (count === 1) return [0]
  if (count <= maxLabels) return Array.from({ length: count }, (_, index) => index)
  const indices = new Set<number>([0, count - 1])
  const innerSlots = maxLabels - 2
  for (let slot = 1; slot <= innerSlots; slot++) {
    indices.add(Math.round((slot * (count - 1)) / (innerSlots + 1)))
  }
  return [...indices].sort((a, b) => a - b)
}

/**
 * Dual-track weight chart layout: raw daily scatter plus the smoothed EMA trend line.
 * Handles empty, single-point and two-point series without collapsing the Y axis.
 */
export function buildWeightTrendLayout(
  inputPoints: readonly WeightTrendInputPoint[],
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
): WeightTrendLayout {
  const padding = { ...DEFAULT_PADDING }
  const validPoints = inputPoints
    .filter(
      (point): point is WeightTrendInputPoint & { weightKg: number } =>
        point.weightKg != null && Number.isFinite(point.weightKg) && point.weightKg > 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((point) => ({
      date: point.date,
      weightKg: round1(point.weightKg),
      trendWeightKg:
        point.trendWeightKg != null && Number.isFinite(point.trendWeightKg)
          ? round1(point.trendWeightKg)
          : round1(point.weightKg),
      notes: point.notes ?? null,
    }))

  if (validPoints.length === 0) {
    return {
      width,
      height,
      padding,
      points: [],
      rawPath: '',
      trendPath: '',
      areaPath: '',
      yTicks: [],
      xLabels: [],
      minValue: 0,
      maxValue: 0,
      latest: null,
    }
  }

  const plotWidth = Math.max(1, width - padding.left - padding.right)
  const plotHeight = Math.max(1, height - padding.top - padding.bottom)
  const baselineY = padding.top + plotHeight

  const values = validPoints.flatMap((point) => [point.weightKg, point.trendWeightKg])
  const { min, max, ticks } = computeYAxisRange(values)
  const valueRange = max - min || 1
  const toY = (value: number) => round2(padding.top + ((max - value) / valueRange) * plotHeight)

  // X follows real calendar time, so a long weighing gap reads as a long horizontal span.
  const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000
  const firstDay = dayNumber(validPoints[0].date)
  const lastDay = dayNumber(validPoints[validPoints.length - 1].date)
  const spanDays = lastDay - firstDay
  const timeProportional = validPoints.length > 1 && Number.isFinite(spanDays) && spanDays > 0

  const plottedTrends = smoothPlottedTrend(validPoints.map((point) => point.trendWeightKg))

  const points: WeightChartPoint[] = validPoints.map((point, index) => {
    const x = !timeProportional
      ? validPoints.length === 1
        ? round2(padding.left + plotWidth / 2)
        : round2(padding.left + (index / (validPoints.length - 1)) * plotWidth)
      : round2(padding.left + ((dayNumber(point.date) - firstDay) / spanDays) * plotWidth)
    return {
      index,
      date: point.date,
      dateLabel: formatShortDate(point.date),
      weightKg: point.weightKg,
      trendWeightKg: point.trendWeightKg,
      notes: point.notes,
      x,
      rawY: toY(point.weightKg),
      trendY: toY(plottedTrends[index]),
    }
  })

  const yTicks: WeightTrendTick[] = ticks.map((value) => ({
    value,
    y: toY(value),
    label: formatMetricValue(value),
  }))

  const xLabels: WeightTrendAxisLabel[] = selectAxisIndices(points.length).map((index) => ({
    index,
    x: points[index].x,
    label: points[index].dateLabel,
  }))

  const rawCoords = points.map((point) => ({ x: point.x, y: point.rawY }))
  const trendCoords = points.map((point) => ({ x: point.x, y: point.trendY }))
  const rawPath = rawCoords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${round2(coord.x)} ${round2(coord.y)}`)
    .join(' ')
  const trendPath = buildSmoothLinePath(trendCoords)
  const areaPath = buildAreaPath(trendCoords, trendPath, baselineY)

  return {
    width,
    height,
    padding,
    points,
    rawPath,
    trendPath,
    areaPath,
    yTicks,
    xLabels,
    minValue: min,
    maxValue: max,
    latest: points[points.length - 1] ?? null,
  }
}

export function formatWeightValue(value: number): string {
  return formatMetricValue(value)
}

export function weightDeltaText(rawWeightKg: number, trendWeightKg: number): string {
  const delta = round1(rawWeightKg - trendWeightKg)
  if (delta === 0) return '±0'
  return delta > 0 ? `+${formatMetricValue(delta)}` : formatMetricValue(delta)
}
