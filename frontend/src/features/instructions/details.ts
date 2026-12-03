import type { Retakes, StartDetail } from '@/features/survey-logic/types'
import { shortDate } from '@/lib/format'

/** Matches the estimate on My surveys (backend SECONDS_PER_QUESTION). */
const SECONDS_PER_QUESTION = 20

export interface DetailFacts {
  /** Questions shown before any answer (conditions may add more). */
  questions: number
  /** Video lengths in seconds; null when unknown (an internal link). */
  videoSeconds: (number | null)[]
  passMark: number | null
  retakes: Retakes | null
  maxAttempts: number
  dueDate: string | null
}

function plural(n: number, word: string): string {
  return `${String(n)} ${word}${n === 1 ? '' : 's'}`
}

function attemptsText(retakes: Retakes, max: number): string {
  if (retakes === 'none') return 'One attempt'
  if (retakes === 'limit') return `Up to ${String(max)} attempts`
  if (retakes === 'until_pass') return 'Retake until you pass'
  return 'Retake until every answer is right'
}

/** The start page's details as short phrases, in a fixed order; ones that don't apply drop out. */
export function startDetails(chosen: readonly StartDetail[], facts: DetailFacts): string[] {
  const want = new Set(chosen)
  const out: string[] = []
  if (want.has('questions') && facts.questions > 0) out.push(plural(facts.questions, 'question'))
  if (want.has('time')) {
    const seconds =
      facts.questions * SECONDS_PER_QUESTION +
      facts.videoSeconds.reduce<number>((sum, s) => sum + (s ?? 0), 0)
    const minutes = Math.max(1, Math.round(seconds / 60))
    const unknown = facts.videoSeconds.some((s) => s === null)
    out.push(`About ${plural(minutes, 'minute')}${unknown ? ' plus videos' : ''}`)
  }
  if (want.has('videos') && facts.videoSeconds.length) {
    out.push(plural(facts.videoSeconds.length, 'video'))
  }
  if (want.has('pass_mark') && facts.passMark !== null) {
    out.push(`Pass mark ${String(facts.passMark)}%`)
  }
  if (want.has('attempts') && facts.retakes)
    out.push(attemptsText(facts.retakes, facts.maxAttempts))
  if (want.has('due_date') && facts.dueDate) out.push(`Due ${shortDate(facts.dueDate)}`)
  return out
}
