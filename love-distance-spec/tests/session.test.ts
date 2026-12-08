import assert from 'node:assert/strict'
import { test } from 'node:test'
import { questions } from '../src/data.ts'
import { calculateDistance } from '../src/distance.ts'
import { goBack, goForward, loadSession, newSession, orderedOptions, persistSession, recordChoice, STORAGE_KEY, type Session } from '../src/session.ts'
import { httpsUrl, readShow } from '../src/show.ts'
import { answersFor } from './fixtures.ts'

function memoryStorage() {
  const entries = new Map<string, string>()
  const access = () => ({
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value) },
    removeItem: (key: string) => { entries.delete(key) },
  })
  return { access, entries }
}

const quiz = (): Session => ({ ...newSession(2026), stage: 'quiz' })

test('allows one answer per question and rejects stale actions and unanswered advances', () => {
  const start = quiz()
  assert.equal(goForward(start, 0), start)
  assert.equal(recordChoice(start, 1, 'Q02_A'), start)
  assert.equal(recordChoice(start, 0, 'Q02_A'), start)
  const selected = recordChoice(start, 0, 'Q01_A')
  const second = goForward(selected, 0)
  assert.equal(second.index, 1)
  assert.equal(goForward(second, 0), second)
  assert.equal(recordChoice(second, 0, 'Q01_B'), second)
  assert.equal(second.answers.Q01, 'Q01_A')
  const modified = recordChoice(goBack(second), 0, 'Q01_D')
  assert.deepEqual(modified.answers, { Q01: 'Q01_D' })
  assert.equal(goBack(modified).stage, 'intro')
  assert.equal(goBack(goBack(modified)).index, 0)
})

test('restores progress with the same options and resets the session on request', () => {
  const { access } = memoryStorage()
  const stage1 = recordChoice(quiz(), 0, 'Q01_A')
  persistSession(access, stage1)
  assert.deepEqual(loadSession(access), stage1)
  const stage2 = goForward(stage1, 0)
  persistSession(access, stage2)
  const restored = loadSession(access)!
  assert.deepEqual(restored, stage2)
  assert.deepEqual(orderedOptions(questions[1], restored.seed), orderedOptions(questions[1], stage1.seed))
  persistSession(access, null)
  assert.equal(loadSession(access), null)
  assert.deepEqual(newSession(7).answers, {})
})

test('reload during measurement reveals the exact saved combination', () => {
  const { access } = memoryStorage()
  const answers = answersFor('N2')
  const completed: Session = { ...quiz(), stage: 'measuring', index: 15, answers }
  persistSession(access, completed)
  const restored = loadSession(access)!
  assert.equal(restored.stage, 'result')
  assert.deepEqual(calculateDistance(restored.answers), calculateDistance(answers))
  persistSession(access, restored)
  assert.deepEqual(loadSession(access), restored)
  assert.equal(goForward({ ...completed, stage: 'quiz' }, 15).index, 15)
})

test('rejects invalid storage without blocking use when storage is unavailable', () => {
  const { access, entries } = memoryStorage()
  for (const raw of [
    '{', 'null', 'false', '[]', JSON.stringify({ ...quiz(), version: 0 }),
    JSON.stringify({ ...quiz(), index: 1 }), JSON.stringify({ ...quiz(), answers: { Q01: 'Q02_A' } }),
    JSON.stringify({ ...quiz(), answers: { Q02: 'Q02_A' } }), JSON.stringify({ ...quiz(), index: -1 }),
    JSON.stringify({ ...quiz(), stage: 'result' }),
  ]) {
    entries.set(STORAGE_KEY, raw)
    assert.equal(loadSession(access), null, raw)
  }
  const denied = () => { throw new Error('Storage disabled') }
  assert.equal(loadSession(denied), null)
  assert.doesNotThrow(() => persistSession(denied, quiz()))
  assert.doesNotThrow(() => persistSession(denied, null))
})

test('show details exclude empty fields and only use configured HTTPS links and local logos', () => {
  const config = { introduction: '', introductionUrl: '', performanceTime: '', venue: '', organizer: '', logo: '', quizUrl: '' }
  assert.deepEqual(readShow(config).info, [])
  assert.equal(readShow(config).hasDetails, false)
  assert.equal(readShow({ ...config, venue: '剧场', logo: 'images/acme.svg' }).logo, './images/acme.svg')
  assert.equal(readShow({ ...config, venue: '剧场' }).hasDetails, true)
  for (const url of ['javascript:alert(1)', 'http://example.com', '//example.com', 'https://']) assert.equal(httpsUrl(url), '')
  assert.equal(httpsUrl(' https://example.com/distance '), 'https://example.com/distance')
  assert.equal(readShow({ ...config, logo: 'https://example.com/logo.png' }).logo, '')
})
