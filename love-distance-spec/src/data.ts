import questionData from '../QUESTIONS.json' with { type: 'json' }
import resultData from '../RESULTS.json' with { type: 'json' }

export type Theme = 'negative' | 'contact' | 'reach' | 'home' | 'neighborhood' | 'far' | 'earth' | 'space'
export type Option = { id: string; text: string; S: number; H: number }
export type Question = { id: string; type: 'single' | 'boolean'; prompt: string; options: Option[] }
export type ResultBand = {
  id: string
  minMeters: number
  maxMeters: number
  maxInclusive: boolean
  theme: Theme
  themeName: string
  description: string
}
type Results = {
  unit: 'meter'
  normal: (ResultBand & { S: number })[]
  hidden: (ResultBand & { H: number; minS: number; maxS: number })[]
}

export const questions = questionData as Question[]
export const bands = resultData as Results
export type Answers = Partial<Record<string, string>>
