import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { bands, questions } from '../src/data.ts'
import { calculateDistance, formatDistance, matchBand, sampleTicks, scoreAnswers, TICKS_PER_METER } from '../src/distance.ts'
import { resultGraphic } from '../src/graphics.ts'
import { orderedOptions } from '../src/session.ts'
import { answersFor, distribution } from './fixtures.ts'

const entries = [...bands.normal, ...bands.hidden]

test('question shape, IDs, independent score axes and option distributions', () => {
  assert.equal(questions.length, 16)
  assert.equal(questions.filter(({ type }) => type === 'single').length, 11)
  assert.equal(questions.filter(({ type }) => type === 'boolean').length, 5)
  const ids = questions.flatMap(q => q.options.map(option => option.id))
  assert.equal(ids.length, new Set(ids).size)
  const hidden = new Map([['Q03', 4], ['Q07', 3], ['Q11', 2], ['Q14', 1]])
  for (const [i, q] of questions.entries()) {
    assert.equal(q.id, 'Q' + String(i + 1).padStart(2, '0'))
    const S = q.options.map(option => option.S).sort()
    const H = q.options.map(option => option.H).sort()
    const hiddenWeight = hidden.get(q.id)
    if (hiddenWeight) {
      assert.ok(S.every(score => score === 0))
      assert.deepEqual(H, [...Array(q.options.length - 1).fill(0), hiddenWeight])
    } else {
      assert.ok(H.every(score => score === 0))
      assert.deepEqual(S, q.type === 'single' ? [0, 1, 2, 3, 4] : [0, 2])
    }
    if (q.type === 'boolean') assert.deepEqual(q.options.map(option => option.text), ['是', '否'])
  }
})

test('matches the reference count and percentage for every reachable band', () => {
  const ref = readFileSync(new URL('../REFERENCE_CHECK.md', import.meta.url), 'utf8')
  const rows = [...ref.matchAll(/^\| ((?:R\d{2}|N\d)) \| ([\d,]+) \| ([\d.]+)% \|$/gm)]
  const counts = new Map<string, number>()
  const cells = distribution()
  assert.deepEqual([...new Set(cells.map(cell => cell.S))].sort((a, b) => a - b), Array.from({ length: 41 }, (_, i) => i))
  assert.deepEqual([...new Set(cells.map(cell => cell.H))].sort((a, b) => a - b), Array.from({ length: 11 }, (_, i) => i))
  for (const { S, H, count, answers } of cells) {
    const band = matchBand(S, H)!
    assert.equal(calculateDistance(answers)?.band, band)
    const actual = scoreAnswers(answers)
    assert.equal(actual?.S, S)
    assert.equal(actual?.H, H)
    counts.set(band.id, (counts.get(band.id) ?? 0) + count)
  }
  const total = [...counts.values()].reduce((a, b) => a + b)
  assert.equal(total, 800_000_000)
  assert.equal(counts.size, 45)
  assert.equal(rows.length, 45)
  for (const [, id, count, pct] of rows) {
    assert.equal(counts.get(id), Number(count.replaceAll(',', '')), id)
    assert.equal((counts.get(id)! / total * 100).toFixed(9), pct, id)
  }
  const negativeTotal = bands.hidden.reduce((n, band) => n + counts.get(band.id)!, 0)
  assert.equal(negativeTotal, 52_850)
})

test('negative bands take precedence only at the configured thresholds', () => {
  for (const [S, H, id] of [
    [0, 10, 'N1'], [2, 10, 'N1'], [3, 10, 'N2'], [5, 10, 'N2'],
    [6, 10, 'N3'], [8, 10, 'N3'], [9, 10, 'R09'],
    [0, 9, 'N4'], [8, 9, 'N4'], [9, 9, 'R09'], [0, 8, 'R00'], [8, 8, 'R08'],
  ] as const) assert.equal(matchBand(S, H)?.id, id)
  assert.equal(matchBand(41, 10), undefined)
})

test('real combinations use the corresponding copy and drawable SVG for every result', () => {
  const graphics = new Map<string, string>()
  for (const band of entries) {
    const distance = calculateDistance(answersFor(band.id))!
    assert.equal(distance.band, band)
    assert.equal(distance.band.description, band.description)
    assert.equal(distance.ticks < 0, band.theme === 'negative')
    assert.match(resultGraphic(distance), /^<svg .*<\/svg>$/s)
    graphics.set(band.theme, resultGraphic(distance))
  }
  assert.equal(graphics.size, 8)
  assert.equal(new Set(graphics.values()).size, 8)
})

test('normal bands are continuous and endpoints are never shared by adjacent bands', () => {
  for (const [i, band] of bands.normal.entries()) {
    assert.equal(band.S, i)
    assert.equal(band.minMeters, i === 0 ? 0 : bands.normal[i - 1].maxMeters)
    assert.equal(band.maxInclusive, i === 40)
  }
  for (const [i, band] of bands.hidden.entries()) {
    assert.equal(band.minMeters, i === 0 ? -.15 : bands.hidden[i - 1].maxMeters)
    assert.equal(band.maxInclusive, i === 3)
  }
  assert.equal(formatDistance(sampleTicks(bands.hidden[0], 0)).text, '−15 cm')
  assert.equal(formatDistance(sampleTicks(bands.hidden[3], 1)).text, '−0.1 cm')
  assert.equal(formatDistance(sampleTicks(bands.normal[40], 1)).text, '50,000,000 km')
})

test('quantization and displayed samples stay inside every interval', () => {
  const scale = { cm: .01, m: 1, km: 1000 }
  for (const band of entries) {
    for (let i = 0; i <= 2000; i++) {
      const ticks = sampleTicks(band, i / 2000)
      const { number, unit } = formatDistance(ticks)
      const parsed = Number(number.replace('−', '-').replaceAll(',', ''))
      const shownTicks = Math.round(parsed * scale[unit] * TICKS_PER_METER)
      assert.equal(shownTicks, ticks, band.id)
      assert.ok(ticks >= Math.round(band.minMeters * TICKS_PER_METER), band.id)
      const max = Math.round(band.maxMeters * TICKS_PER_METER)
      assert.ok(band.maxInclusive ? ticks <= max : ticks < max, band.id)
      assert.ok(!Object.is(parsed, -0))
      assert.ok(Number.isFinite(parsed))
      assert.match(number, /^−?[\d,]+(?:\.\d{1,2})?$/)
    }
  }
  for (const [ticks, text] of [
    [0, '0 cm'], [-1, '−0.01 cm'], [9_999, '99.99 cm'], [10_000, '1 m'],
    [9_999_900, '999.99 m'], [10_000_000, '1 km'], [12_500_000, '1.25 km'],
    [10_000_000_000, '1,000 km'],
  ] as const) assert.equal(formatDistance(ticks).text, text)
})

test('stable versioned distance depends on ordered IDs, independent of option order', () => {
  const answers = answersFor('R20')
  const result = calculateDistance(answers)!
  assert.equal(result.text, calculateDistance(JSON.parse(JSON.stringify(answers)))?.text)
  for (let seed = 0; seed < 32; seed++) {
    const reordered = Object.fromEntries(questions.toReversed().map(q => [
      q.id, orderedOptions(q, seed).find(option => option.id === answers[q.id])!.id,
    ]))
    assert.deepEqual(calculateDistance(reordered), result)
  }
  const q = questions.find(({ id }) => id === 'Q03')!
  const a = calculateDistance({ ...answers, [q.id]: q.options[0].id })!
  const b = calculateDistance({ ...answers, [q.id]: q.options[1].id })!
  assert.equal(a.band.id, b.band.id)
  assert.notEqual(a.ticks, b.ticks)
  assert.equal(calculateDistance({ ...answers, Q13: 'Q11_A' }), null)
  assert.equal(calculateDistance({ Q01: 'Q01_A' }), null)
})
