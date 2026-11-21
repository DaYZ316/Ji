export type E1rmTrendPoint = {
  date: string
  e1rm: number
  weight?: number
  reps?: number
}

export type TrendChartPoint = E1rmTrendPoint & {
  index: number
  x: number
  y: number
  dateLabel: string
}

export type TrendChartTick = {
  value: number
  y: number
  label: string
}

export type TrendChartAxisLabel = {
  index: number
  x: number
  label: string
}

export type TrendChartPadding = {
  top: number
  right: number
  bottom: number
  left: number
}

export type TrendChartLayout = {
  width: number
  height: number
  padding: TrendChartPadding
  points: TrendChartPoint[]
  linePath: string
  areaPath: string
  yTicks: TrendChartTick[]
  xLabels: TrendChartAxisLabel[]
  minValue: number
  maxValue: number
  latest: TrendChartPoint | null
  peak: TrendChartPoint | null
}

export type MuscleDistributionItem = {
  key: string
  label: string
  primarySets: number
  secondarySets?: number
}

export type MuscleDistributionRow = {
  key: string
  label: string
  primarySets: number
  secondarySets: number
  totalSets: number
  sharePercent: number
  barPrimaryWidth: number
  barSecondaryWidth: number
}

export type MuscleDistributionLayout = {
  rows: MuscleDistributionRow[]
  maxRowSets: number
  totalPrimarySets: number
  totalSecondarySets: number
  totalSets: number
}

const DEFAULT_TREND_WIDTH = 640
const DEFAULT_TREND_HEIGHT = 220
const DEFAULT_TREND_PADDING: TrendChartPadding = {
  top: 20,
  right: 20,
  bottom: 34,
  left: 48,
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Epley 1RM estimation: w * (1 + r / 30), rounded to 1 decimal place (HALF_UP).
 * Returns null for non-finite inputs, weight <= 0, or reps < 1.
 */
export function calculateEpleyE1rm(weightKg: number, reps: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps)) return null
  if (!(weightKg > 0 && reps >= 1)) return null
  return Math.round((weightKg * 10 * (30 + reps)) / 30 + 1e-9) / 10
}

/**
 * Formats an ISO date string (YYYY-MM-DD or ISO timestamp) into a compact MM/DD label
 * without shifting across local timezones.
 */
export function formatShortDate(date: string): string {
  const trimmed = date.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed)
  if (match) return `${match[2]}/${match[3]}`
  const parsed = Date.parse(trimmed)
  if (Number.isFinite(parsed)) {
    const dt = new Date(parsed)
    const month = String(dt.getUTCMonth() + 1).padStart(2, '0')
    const day = String(dt.getUTCDate()).padStart(2, '0')
    return `${month}/${day}`
  }
  return trimmed
}

export function formatMetricValue(value: number): string {
  const rounded = round1(value)
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function niceStep(rawStep: number): number {
  if (!(rawStep > 0) || !Number.isFinite(rawStep)) return 1
  const exponent = Math.floor(Math.log10(rawStep))
  const magnitude = 10 ** exponent
  const fraction = rawStep / magnitude
  if (fraction <= 1) return magnitude
  if (fraction <= 2) return 2 * magnitude
  if (fraction <= 2.5) return 2.5 * magnitude
  if (fraction <= 5) return 5 * magnitude
  return 10 * magnitude
}

function stepDecimals(step: number): number {
  if (!(step > 0) || !Number.isFinite(step)) return 1
  const exponent = Math.floor(Math.log10(step))
  const magnitude = 10 ** exponent
  const fraction = Math.round((step / magnitude) * 10) / 10
  const extra = fraction === 2.5 ? 1 : 0
  return Math.max(0, -exponent + extra)
}

function roundTo(value: number, decimals: number): number {
  const clamped = Math.max(0, Math.min(10, decimals))
  const factor = 10 ** clamped
  return Math.round(value * factor) / factor
}

function formatTickLabel(value: number): string {
  return round1(value) === value ? formatMetricValue(value) : String(value)
}

export function computeYAxisRange(
  values: readonly number[],
  targetTickCount = 4,
): { min: number; max: number; ticks: number[] } {
  const valid = values.filter((value) => Number.isFinite(value))
  if (valid.length === 0) return { min: 0, max: 100, ticks: [0, 50, 100] }

  const minRaw = Math.min(...valid)
  const maxRaw = Math.max(...valid)
  const desiredCount = Math.max(2, Math.min(6, Math.round(targetTickCount)))

  let min: number
  let max: number
  let step: number

  if (
    minRaw === maxRaw ||
    maxRaw - minRaw <= 1e-9 * Math.max(1, Math.abs(minRaw), Math.abs(maxRaw))
  ) {
    const anchor = minRaw
    if (anchor === 0 && minRaw === maxRaw) {
      step = 5
      min = 0
      max = 10
    } else {
      step = niceStep(Math.max(Math.abs(anchor) * 0.08, 2.5))
      min = Math.floor((minRaw - step) / step + 1e-12) * step
      if (minRaw >= 0 && min < 0) min = 0
      max = Math.ceil((maxRaw + step) / step - 1e-12) * step
      if (max <= min) max = min + step
    }
  } else {
    const span = maxRaw - minRaw
    step = niceStep(span / (desiredCount - 1))
    min = Math.floor(minRaw / step + 1e-12) * step
    if (minRaw >= 0 && min < 0) min = 0
    max = Math.ceil(maxRaw / step - 1e-12) * step
    if (max <= min) max = min + step
  }

  const decimals = stepDecimals(step)
  min = roundTo(min, decimals)
  max = roundTo(max, decimals)
  if (min > minRaw) min = roundTo(min - step, decimals)
  if (minRaw >= 0 && min < 0) min = 0
  if (max < maxRaw) max = roundTo(max + step, decimals)
  if (max <= min) max = roundTo(min + step, decimals)

  const ticks: number[] = []
  const count = Math.round((max - min) / step)
  if (count >= 1 && count <= 6) {
    for (let i = 0; i <= count; i++) {
      const tick = i === count ? max : roundTo(min + i * step, decimals)
      if (ticks.length === 0 || tick > ticks[ticks.length - 1]) {
        ticks.push(tick)
      }
    }
  } else {
    const fallbackDecimals = Math.min(10, decimals + 1)
    const fallbackStep = (max - min) / (desiredCount - 1)
    for (let i = 0; i < desiredCount; i++) {
      const tick = i === desiredCount - 1 ? max : roundTo(min + i * fallbackStep, fallbackDecimals)
      if (ticks.length === 0 || tick > ticks[ticks.length - 1]) {
        ticks.push(tick)
      }
    }
  }

  if (ticks.length < 2) {
    return { min, max, ticks: [min, max] }
  }

  return { min, max, ticks }
}

/**
 * Fritsch-Carlson monotone cubic spline so smooth trend lines never overshoot peaks or flat runs.
 */
export function buildSmoothLinePath(coords: readonly { x: number; y: number }[]): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) return `M ${round2(coords[0].x)} ${round2(coords[0].y)}`
  if (coords.length === 2) {
    return `M ${round2(coords[0].x)} ${round2(coords[0].y)} L ${round2(coords[1].x)} ${round2(coords[1].y)}`
  }

  const n = coords.length
  const d: number[] = []
  const dx: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const deltaX = coords[i + 1].x - coords[i].x
    dx.push(deltaX)
    d.push(deltaX !== 0 ? (coords[i + 1].y - coords[i].y) / deltaX : 0)
  }

  const m: number[] = new Array<number>(n).fill(0)
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0
    } else {
      m[i] = (d[i - 1] + d[i]) / 2
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const alpha = m[i] / d[i]
    const beta = m[i + 1] / d[i]
    const magnitude = alpha * alpha + beta * beta
    if (magnitude > 9) {
      const tau = 3 / Math.sqrt(magnitude)
      m[i] = tau * alpha * d[i]
      m[i + 1] = tau * beta * d[i]
    }
  }

  const parts = [`M ${round2(coords[0].x)} ${round2(coords[0].y)}`]
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]
    if (h === 0) {
      parts.push(`L ${round2(coords[i + 1].x)} ${round2(coords[i + 1].y)}`)
      continue
    }
    const c1x = round2(coords[i].x + h / 3)
    const c1y = round2(coords[i].y + (m[i] * h) / 3)
    const c2x = round2(coords[i + 1].x - h / 3)
    const c2y = round2(coords[i + 1].y - (m[i + 1] * h) / 3)
    const endX = round2(coords[i + 1].x)
    const endY = round2(coords[i + 1].y)
    parts.push(`C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`)
  }

  return parts.join(' ')
}

export function buildAreaPath(
  coords: readonly { x: number; y: number }[],
  linePath: string,
  baselineY: number,
): string {
  if (coords.length < 2 || !linePath) return ''
  const first = coords[0]
  const last = coords[coords.length - 1]
  return `${linePath} L ${round2(last.x)} ${round2(baselineY)} L ${round2(first.x)} ${round2(baselineY)} Z`
}

function selectAxisIndices(count: number, maxLabels = 5): number[] {
  if (count <= 0) return []
  if (count === 1) return [0]
  if (count <= maxLabels) return Array.from({ length: count }, (_, index) => index)

  const indices = new Set<number>([0, count - 1])
  const innerSlots = maxLabels - 2
  for (let slot = 1; slot <= innerSlots; slot++) {
    const index = Math.round((slot * (count - 1)) / (innerSlots + 1))
    indices.add(index)
  }
  return [...indices].sort((a, b) => a - b)
}

export function buildE1rmTrendLayout(
  inputPoints: readonly E1rmTrendPoint[],
  options?: {
    width?: number
    height?: number
    padding?: Partial<TrendChartPadding>
    maxXLabels?: number
  },
): TrendChartLayout {
  const width = options?.width ?? DEFAULT_TREND_WIDTH
  const height = options?.height ?? DEFAULT_TREND_HEIGHT
  const padding: TrendChartPadding = {
    top: options?.padding?.top ?? DEFAULT_TREND_PADDING.top,
    right: options?.padding?.right ?? DEFAULT_TREND_PADDING.right,
    bottom: options?.padding?.bottom ?? DEFAULT_TREND_PADDING.bottom,
    left: options?.padding?.left ?? DEFAULT_TREND_PADDING.left,
  }

  const validPoints = inputPoints
    .filter((point) => Number.isFinite(point.e1rm) && point.e1rm >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (validPoints.length === 0) {
    return {
      width,
      height,
      padding,
      points: [],
      linePath: '',
      areaPath: '',
      yTicks: [],
      xLabels: [],
      minValue: 0,
      maxValue: 0,
      latest: null,
      peak: null,
    }
  }

  const plotWidth = Math.max(1, width - padding.left - padding.right)
  const plotHeight = Math.max(1, height - padding.top - padding.bottom)
  const baselineY = padding.top + plotHeight

  const { min, max, ticks } = computeYAxisRange(validPoints.map((point) => point.e1rm))
  const valueRange = max - min || 1

  const toY = (value: number) => round2(padding.top + ((max - value) / valueRange) * plotHeight)

  const points: TrendChartPoint[] = validPoints.map((point, index) => {
    const x =
      validPoints.length === 1
        ? round2(padding.left + plotWidth / 2)
        : round2(padding.left + (index / (validPoints.length - 1)) * plotWidth)
    return {
      ...point,
      e1rm: round1(point.e1rm),
      index,
      x,
      y: toY(point.e1rm),
      dateLabel: formatShortDate(point.date),
    }
  })

  const yTicks: TrendChartTick[] = ticks.map((value) => ({
    value,
    y: toY(value),
    label: formatTickLabel(value),
  }))

  const xLabels: TrendChartAxisLabel[] = selectAxisIndices(
    points.length,
    options?.maxXLabels ?? 5,
  ).map((index) => ({
    index,
    x: points[index].x,
    label: points[index].dateLabel,
  }))

  const linePath = buildSmoothLinePath(points)
  const areaPath = buildAreaPath(points, linePath, baselineY)

  const latest = points[points.length - 1] ?? null
  let peak = points[0] ?? null
  for (const point of points) {
    if (!peak || point.e1rm >= peak.e1rm) peak = point
  }

  return {
    width,
    height,
    padding,
    points,
    linePath,
    areaPath,
    yTicks,
    xLabels,
    minValue: min,
    maxValue: max,
    latest,
    peak,
  }
}

export function buildMuscleDistributionLayout(
  items: readonly MuscleDistributionItem[],
): MuscleDistributionLayout {
  const sanitized = items
    .map((item) => {
      const primarySets =
        Number.isFinite(item.primarySets) && item.primarySets > 0 ? round1(item.primarySets) : 0
      const rawSecondary = item.secondarySets ?? 0
      const secondarySets =
        Number.isFinite(rawSecondary) && rawSecondary > 0 ? round1(rawSecondary) : 0
      return {
        key: item.key,
        label: item.label,
        primarySets,
        secondarySets,
        totalSets: round1(primarySets + secondarySets),
      }
    })
    .filter((item) => item.totalSets > 0)

  if (sanitized.length === 0) {
    return {
      rows: [],
      maxRowSets: 0,
      totalPrimarySets: 0,
      totalSecondarySets: 0,
      totalSets: 0,
    }
  }

  sanitized.sort((a, b) => {
    if (b.primarySets !== a.primarySets) return b.primarySets - a.primarySets
    if (b.secondarySets !== a.secondarySets) return b.secondarySets - a.secondarySets
    return a.label.localeCompare(b.label)
  })

  const maxRowSets = Math.max(...sanitized.map((item) => item.totalSets))
  const totalPrimarySets = round1(sanitized.reduce((sum, item) => sum + item.primarySets, 0))
  const totalSecondarySets = round1(sanitized.reduce((sum, item) => sum + item.secondarySets, 0))
  const totalSets = round1(totalPrimarySets + totalSecondarySets)

  const rows: MuscleDistributionRow[] = sanitized.map((item) => {
    const sharePercent = totalSets > 0 ? Math.round((item.totalSets / totalSets) * 100) : 0
    const barPrimaryWidth = maxRowSets > 0 ? round2((item.primarySets / maxRowSets) * 100) : 0
    const barSecondaryWidth = maxRowSets > 0 ? round2((item.secondarySets / maxRowSets) * 100) : 0

    return {
      ...item,
      sharePercent,
      barPrimaryWidth,
      barSecondaryWidth,
    }
  })

  return {
    rows,
    maxRowSets,
    totalPrimarySets,
    totalSecondarySets,
    totalSets,
  }
}
