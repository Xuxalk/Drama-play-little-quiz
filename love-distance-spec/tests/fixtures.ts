import { questions, type Answers } from '../src/data.ts'
import { matchBand } from '../src/distance.ts'

type Cell = { S: number; H: number; count: number; answers: Answers }

export function distribution() {
  let table = new Map<string, Cell>([['0/0', { S: 0, H: 0, count: 1, answers: {} }]])
  for (const question of questions) {
    const next = new Map<string, Cell>()
    for (const cell of table.values()) {
      for (const option of question.options) {
        const S = cell.S + option.S
        const H = cell.H + option.H
        const key = `${S}/${H}`
        const existing = next.get(key)
        if (existing) existing.count += cell.count
        else next.set(key, { S, H, count: cell.count, answers: { ...cell.answers, [question.id]: option.id } })
      }
    }
    table = next
  }
  return [...table.values()]
}

export function answersFor(id: string) {
  const row = distribution().find(({ S, H }) => matchBand(S, H)?.id === id)
  if (!row) throw new Error(`No answer combination reaches ${id}`)
  return row.answers
}
