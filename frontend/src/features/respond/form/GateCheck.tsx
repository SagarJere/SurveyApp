import { CheckIcon, Loader2Icon, TriangleAlertIcon } from 'lucide-react'

import type { Layout } from '@/features/survey-logic/types'

export type GateState = 'idle' | 'checking' | 'right' | 'wrong' | 'failed'

/**
 * Trainings: under a question that must be answered correctly to go on. The answer is checked
 * on the server (which keeps the answer key): single choice and dropdown as soon as one is
 * picked, other types on Next or Submit (or, all on one page, on moving on).
 */
export function GateCheck({
  state,
  checkedOnPick,
  layout,
}: {
  state: GateState
  checkedOnPick: boolean
  layout: Layout
}) {
  const hint = checkedOnPick
    ? 'Pick the correct answer to continue.'
    : layout === 'all'
      ? 'Your answer is checked when you move on to the next question.'
      : 'Your answer is checked when you press Next.'
  return (
    <div className="flex flex-col gap-1">
      <p role="status" className="m-0 min-h-5 text-sm font-semibold">
        {state === 'checking' ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            Checking…
          </span>
        ) : state === 'right' ? (
          <span className="inline-flex items-center gap-1.5 text-success">
            <CheckIcon className="size-4" aria-hidden="true" />
            Correct
          </span>
        ) : state === 'wrong' ? (
          <span className="inline-flex items-center gap-1.5 text-warn">
            <TriangleAlertIcon className="size-4" aria-hidden="true" />
            Not quite, try again.
          </span>
        ) : state === 'failed' ? (
          <span className="text-warn">We couldn&apos;t check your answer. Try again.</span>
        ) : null}
      </p>
      {state === 'right' ? null : <p className="m-0 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
