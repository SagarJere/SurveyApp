import type { Answers, Draft, Retakes, Theme } from '@/features/survey-logic/types'
import { api } from '@/lib/api'

import type { AssetLinks } from './form/theme-utils'

export interface RespondentParticipation {
  status: 'not_started' | 'in_progress' | 'submitted'
  answers: Answers
  can_edit: boolean
  can_respond_again: boolean
  /** The survey changed since this draft was saved; answers were kept where possible. */
  draft_updated: boolean
  /** When they confirmed the start page's instructions, if it asks for that. */
  acknowledged_at?: string | null
}

/** A training section's video, ready to play. */
export interface PlayableVideo {
  url: string
  allow_seek: boolean
  allow_speed: boolean
  pause_when_away?: boolean
  duration_seconds: number | null
}

export interface VideoProgress {
  furthest_seconds: number
  completed: boolean
}

/** Trainings: a marked question in the answer review, in the attempt's own words. */
export interface ReviewItem {
  question_key: string
  text: string
  correct: boolean
  points: number
  your_answer: string | null
  correct_answer: string
}

/**
 * Trainings: one attempt's result. Score fields are null when the creator hides the score;
 * `review` is null unless the creator's rule allows showing the correct answers now.
 */
export interface AttemptResult {
  attempt_no: number
  score: number | null
  points: number | null
  max_points: number | null
  passed: boolean | null
  pass_mark: number | null
  attempts_used: number
  /** null = no limit. */
  attempts_left: number | null
  review: ReviewItem[] | null
}

/** Trainings: the rules shown before starting, attempts, and the latest result. */
export interface TrainingInfo {
  /** null when there's none, or the creator doesn't show it up front. */
  pass_mark: number | null
  retakes: Retakes
  max_attempts: number
  attempts_used: number
  attempts_left: number | null
  last_result: AttemptResult | null
}

export interface RespondentSurvey extends Pick<
  Draft,
  'title' | 'description' | 'settings' | 'theme' | 'sections' | 'questions'
> {
  survey_id: string
  kind: 'survey' | 'training'
  version_no: number
  assets: Record<string, AssetLinks>
  /** Trainings: section key -> its video, and how far this person got in each. */
  videos: Record<string, PlayableVideo>
  video_progress: Record<string, VideoProgress>
  /** Trainings only. Never includes an answer key. */
  training?: TrainingInfo | null
  participation: RespondentParticipation
}

export interface SubmitResult {
  status: 'submitted'
  submitted_at: string
  can_edit: boolean
  can_respond_again: boolean
  /** Trainings: the attempt's result, scored on the server. */
  training?: AttemptResult | null
}

export interface MySurvey {
  id: string
  title: string
  description: string
  status: 'pending' | 'in_progress' | 'submitted'
  open: boolean
  closes_at: string | null
  minutes: number
  progress: number | null
  accent: Theme['accent']
  cover: AssetLinks | null
  submitted_at: string | null
  /** Trainings: section videos, and how many this person has finished. */
  videos_total: number
  videos_done: number
  /** Trainings: attempts, and the best score and pass (null when the score is hidden). */
  /** Trainings: an optional due date (YYYY-MM-DD). */
  due_date?: string | null
  attempts_used?: number
  attempts_left?: number | null
  best_score?: number | null
  passed?: boolean | null
}

export const respondKeys = {
  mine: ['me', 'surveys'] as const,
  trainings: ['me', 'trainings'] as const,
  survey: (id: string) => ['respond', id] as const,
}

export async function listMySurveys(signal?: AbortSignal): Promise<MySurvey[]> {
  return (await api.get<MySurvey[]>('/me/surveys', { signal })).data
}

export async function listMyTrainings(signal?: AbortSignal): Promise<MySurvey[]> {
  return (await api.get<MySurvey[]>('/me/trainings', { signal })).data
}

/** Save how far someone got in a section's video (quietly: the player retries next time). */
export async function saveVideoProgress(
  id: string,
  sectionKey: string,
  furthestSeconds: number,
  completed: boolean,
): Promise<VideoProgress> {
  return (
    await api.put<VideoProgress>(
      `/respond/${id}/videos/${sectionKey}`,
      { furthest_seconds: Math.floor(furthestSeconds), completed },
      { skipErrorToast: true },
    )
  ).data
}

export async function getRespondentSurvey(
  id: string,
  signal?: AbortSignal,
): Promise<RespondentSurvey> {
  // Access problems (not in the audience, closed) are shown as full-page messages.
  return (await api.get<RespondentSurvey>(`/respond/${id}`, { signal, skipErrorToast: true })).data
}

export async function saveRespondentDraft(
  id: string,
  answers: Answers,
): Promise<{ saved_at: string }> {
  return (
    await api.put<{ saved_at: string }>(
      `/respond/${id}/draft`,
      { answers },
      { skipErrorToast: true },
    )
  ).data
}

/** Confirm the start page's instructions (the server keeps the first time). */
export async function acknowledgeInstructions(id: string): Promise<string> {
  return (
    await api.post<{ acknowledged_at: string }>(`/respond/${id}/acknowledge`, undefined, {
      skipErrorToast: true,
    })
  ).data.acknowledged_at
}

/** Trainings: is this answer to a "must answer correctly" question right? (Yes or no only.) */
export async function checkAnswer(
  id: string,
  questionKey: string,
  answer: unknown,
): Promise<boolean> {
  return (
    await api.post<{ correct: boolean }>(
      `/respond/${id}/check`,
      { question_key: questionKey, answer },
      { skipErrorToast: true },
    )
  ).data.correct
}

export async function submitAnswers(id: string, answers: Answers): Promise<SubmitResult> {
  return (
    await api.post<SubmitResult>(`/respond/${id}/submit`, { answers }, { skipErrorToast: true })
  ).data
}
