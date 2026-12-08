import { questions, type Answers, type Question } from './data.ts'
import { hashKey } from './distance.ts'

export const STORAGE_KEY = 'distance-of-love:session'
const VERSION = 1
type Stage = 'intro' | 'quiz' | 'measuring' | 'result'
export type Session = { version: number; stage: Stage; index: number; seed: number; answers: Answers }
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function newSession(seed = Math.floor(Math.random() * 2 ** 32)): Session {
  return { version: VERSION, stage: 'intro', index: 0, seed, answers: {} }
}

export function orderedOptions(question: Question, seed: number) {
  const options = question.options.slice()
  if (question.type === 'boolean') return options
  for (let i = options.length - 1; i > 0; i--) {
    const j = hashKey(`${seed}:${question.id}:${i}`) % (i + 1)
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  return options
}

export function loadSession(access: StorageAccess): Session | null {
  try {
    const raw = access().getItem(STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as Session
    if (
      !stored || stored.version !== VERSION ||
      !['intro', 'quiz', 'measuring', 'result'].includes(stored.stage) ||
      !Number.isInteger(stored.seed) || stored.seed < 0 || stored.seed >= 2 ** 32 ||
      !Number.isInteger(stored.index) || stored.index < 0 || stored.index >= questions.length ||
      !stored.answers || typeof stored.answers !== 'object' || Array.isArray(stored.answers)
    ) return null

    let answered = 0
    for (const question of questions) {
      const optionId = stored.answers[question.id]
      if (optionId === undefined) break
      if (!question.options.some(option => option.id === optionId)) return null
      answered++
    }
    if (Object.keys(stored.answers).length !== answered || stored.index > answered) return null
    if (stored.stage === 'intro' && stored.index !== 0) return null
    if (stored.stage === 'measuring' || stored.stage === 'result') {
      if (answered !== questions.length || stored.index !== questions.length - 1) return null
      // A reload while the instrument is running reveals the same completed result.
      return { ...stored, stage: 'result' }
    }
    return stored
  } catch {
    return null
  }
}

export function persistSession(access: StorageAccess, session: Session | null) {
  try {
    const storage = access()
    if (session) storage.setItem(STORAGE_KEY, JSON.stringify(session))
    else storage.removeItem(STORAGE_KEY)
  } catch {
    // Private browsing and storage restrictions can leave this session in memory.
  }
}

export function recordChoice(session: Session, index: number, id: string): Session {
  if (session.stage !== 'quiz' || index !== session.index) return session
  const question = questions[index]
  if (!question?.options.some(option => option.id === id)) return session
  return { ...session, answers: { ...session.answers, [question.id]: id } }
}

export function goForward(session: Session, index: number): Session {
  if (session.stage !== 'quiz' || index !== session.index || index >= questions.length - 1) return session
  if (!session.answers[questions[index].id]) return session
  return { ...session, index: index + 1 }
}

export function goBack(session: Session): Session {
  if (session.stage !== 'quiz') return session
  if (session.index === 0) {
    return { ...session, stage: 'intro' }
  }
  return { ...session, index: session.index - 1 }
}
