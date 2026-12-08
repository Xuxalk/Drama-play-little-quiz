import { bands, questions, type Answers, type ResultBand } from './data.ts'

export const ALGORITHM_VERSION = 'distance-v1'
export const TICKS_PER_METER = 10_000

export function hashKey(key: string): number {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  }
  // Avalanche the bits before mapping the hash to a distance interval.
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85ebca6b)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xc2b2ae35)
  return (hash ^ (hash >>> 16)) >>> 0
}

export function scoreAnswers(answers: Answers) {
  let S = 0
  let H = 0
  const ids: string[] = []
  for (const question of questions) {
    const option = question.options.find(({ id }) => id === answers[question.id])
    if (!option) return null
    S += option.S
    H += option.H
    ids.push(option.id)
  }
  return { S, H, ids: ids.sort() }
}

export function matchBand(S: number, H: number): ResultBand | undefined {
  return bands.hidden.find(band => H === band.H && S >= band.minS && S <= band.maxS)
    ?? bands.normal[S]
}

type Unit = 'cm' | 'm' | 'km'
const grids: { low: number; high: number; step: number; unit: Unit; unitTicks: number }[] = [
  { low: -Infinity, high: 9_999, step: 1, unit: 'cm', unitTicks: 100 },
  { low: 10_000, high: 9_999_999, step: 100, unit: 'm', unitTicks: 10_000 },
  { low: 10_000_000, high: 9_999_999_999, step: 100_000, unit: 'km', unitTicks: 10_000_000 },
  { low: 10_000_000_000, high: Infinity, step: 10_000_000, unit: 'km', unitTicks: 10_000_000 },
]

export function sampleTicks(band: ResultBand, fraction: number): number {
  const lower = Math.round(band.minMeters * TICKS_PER_METER)
  const upper = Math.round(band.maxMeters * TICKS_PER_METER) - Number(!band.maxInclusive)
  const range = upper - lower + 1
  const target = lower + Math.min(range - 1, Math.floor(range * fraction))
  const grid = grids.find(({ high }) => target <= high)!
  const first = Math.ceil(Math.max(lower, grid.low) / grid.step) * grid.step
  const last = Math.floor(Math.min(upper, grid.high) / grid.step) * grid.step
  if (first > last) throw new Error('The distance interval has no displayable value.')
  return Math.max(first, Math.min(last, Math.round(target / grid.step) * grid.step)) || 0
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export function formatDistance(ticks: number) {
  const grid = grids.find(({ high }) => ticks <= high)!
  const number = (ticks < 0 ? '−' : '') + numberFormat.format(Math.abs(ticks) / grid.unitTicks)
  return { number, unit: grid.unit, text: `${number} ${grid.unit}` }
}

export function calculateDistance(answers: Answers) {
  const score = scoreAnswers(answers)
  if (!score) return null
  const band = matchBand(score.S, score.H)
  if (!band) return null
  const fraction = hashKey([ALGORITHM_VERSION, ...score.ids].join('|')) / 2 ** 32
  const ticks = sampleTicks(band, fraction)
  return { band, ticks, ...formatDistance(ticks) }
}

export type Distance = NonNullable<ReturnType<typeof calculateDistance>>
