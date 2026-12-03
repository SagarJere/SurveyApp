import type { RichDoc } from '@/lib/rich-doc'

/** The builder's draft document. Mirrors backend/app/schemas/draft.py (docs/03-data-model.md). */

export type QuestionType =
  'single' | 'multi' | 'dropdown' | 'rating' | 'short' | 'long' | 'money' | 'number'
export type ConditionOp = 'is' | 'not' | 'gte' | 'lte' | 'gt' | 'lt'
export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED'
export type Layout = 'all' | 'section' | 'step'
export type BackgroundStyle = 'none' | 'color' | 'image'

export interface Condition {
  /** Key of the question this depends on. */
  src: string
  op: ConditionOp
  /** Option key for choice sources, a number for rating, money and number sources. */
  val: string | number | null
}

export interface Option {
  key: string
  label: string
}

export interface MoneyConfig {
  currency: Currency
  min: number | null
  max: number | null
  decimals: boolean
}

/** Number settings. Prefixed, so switching between Money and Number keeps both. */
export interface NumberConfig {
  number_min: number | null
  number_max: number | null
  number_decimals: boolean
  /** Shown after the answer box and in results, e.g. "people", "km". */
  number_unit: string
}

export interface Question {
  key: string
  section_key: string
  type: QuestionType
  text: string
  help: string
  required: boolean
  options: Option[]
  /** Money or number settings. Kept when the type changes, so changing back restores them. */
  config: Partial<MoneyConfig> & Partial<NumberConfig> & Record<string, unknown>
  condition: Condition | null
  /** Trainings: the answer key, or null when the question isn't marked. */
  quiz?: QuizKey | null
  /**
   * Respondent payload only: the person must answer this correctly to go on. Sent instead of
   * the answer key, which stays on the server.
   */
  must_be_correct?: boolean
}

/**
 * Trainings: a question's correct answer and points (docs/09-trainings.md). Choice questions
 * use `correct_options`; Number uses `correct_min`..`correct_max` (an exact value is min = max).
 */
export interface QuizKey {
  points: number
  correct_options?: string[]
  correct_min?: number | null
  correct_max?: number | null
  /** They can't go past this question until it's right; the final, correct answer scores. */
  must_be_correct?: boolean
}

export type Retakes = 'none' | 'limit' | 'until_pass' | 'until_perfect'
export type ShowAnswers = 'after_pass_or_last' | 'always' | 'never'

/** Trainings: pass mark, what people see after submitting, and retakes. */
export interface QuizSettings {
  /** 1–100, or null for no pass mark. */
  pass_mark: number | null
  show_pass_mark: boolean
  show_score: boolean
  show_answers: ShowAnswers
  retakes: Retakes
  /** 2–10, used when retakes is "limit". */
  max_attempts: number
}

/** Trainings: the video at the top of a section (docs/09-trainings.md). */
export interface SectionVideo {
  source: 'upload' | 'link'
  /** source "upload": the uploaded video's id. */
  asset_id?: string | null
  /** source "link": an http(s) address of an MP4/WebM on the internal video server. */
  url?: string | null
  allow_seek: boolean
  allow_speed: boolean
  /** Pause when the person clicks elsewhere, leaves the tab or app, or scrolls it away. */
  pause_when_away?: boolean
}

/** Instructions in a section: before its video, or before its questions (after the video). */
export interface SectionInstructions {
  /** Plain words (older instructions: "- bullets" and **bold**). */
  text: string
  /** The rich-text editor's document; the server keeps only the allowed formatting. */
  doc?: RichDoc | null
  placement: 'before_video' | 'before_questions'
}

export interface Section {
  key: string
  title: string
  description: string
  condition: Condition | null
  /** Trainings only. */
  video?: SectionVideo | null
  instructions?: SectionInstructions | null
}

export type StartDetail = 'questions' | 'time' | 'videos' | 'pass_mark' | 'attempts' | 'due_date'

/** A page before the first question: instructions, details and an optional confirmation. */
export interface StartPage {
  enabled: boolean
  /** Plain words (older instructions: "- bullets" and **bold**). */
  text: string
  /** The rich-text editor's document; the server keeps only the allowed formatting. */
  doc?: RichDoc | null
  /** Details worked out from the survey; each shows only when it applies. */
  details: StartDetail[]
  /** Tick "I have read…" before Start; recorded on the server. */
  require_ack: boolean
  ack_label: string
}

export interface SurveySettings {
  layout: Layout
  show_navigator: boolean
  auto_next: boolean
  one_response: boolean
  allow_edit: boolean
  anonymous: boolean
  opens_at: string | null
  closes_at: string | null
  /** Trainings only: an optional due date (YYYY-MM-DD). */
  due_date?: string | null
  /** Trainings only. */
  quiz?: QuizSettings | null
  start_page?: StartPage | null
}

export interface Theme {
  cover: string | null
  background_style: BackgroundStyle
  background: string | null
  background_color: string
  blur: boolean
  overlay: number
  accent: string
}

export interface Draft {
  title: string
  description: string
  settings: SurveySettings
  theme: Theme
  sections: Section[]
  /** Always in display order, grouped by section in section order. */
  questions: Question[]
}

/** Answers keyed by question key. */
export type Answers = Record<string, unknown>
