import type { StartDetail, StartPage } from '@/features/survey-logic/types'

/** Matches backend/app/schemas/draft.py MAX_INSTRUCTIONS_LENGTH. */
export const MAX_INSTRUCTIONS = 5000

export const FORMATTING_HINT =
  'Leave a blank line between paragraphs. Start a line with "- " for a bullet. Put **two asterisks** around text to make it bold.'

export const DETAIL_LABELS: Record<StartDetail, string> = {
  questions: 'Number of questions',
  time: 'About how long it takes',
  videos: 'Number of videos',
  pass_mark: 'Pass mark',
  attempts: 'Attempts allowed',
  due_date: 'Due date',
}

/** Details that only mean something in a training. */
export const TRAINING_DETAILS: ReadonlySet<StartDetail> = new Set([
  'videos',
  'pass_mark',
  'attempts',
  'due_date',
])

export const NEW_START_PAGE: StartPage = {
  enabled: true,
  text: '',
  details: ['questions', 'time', 'videos', 'pass_mark', 'attempts', 'due_date'],
  require_ack: false,
  ack_label: 'I have read and understood the instructions',
}
