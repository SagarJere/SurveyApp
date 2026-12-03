import { CheckIcon, Loader2Icon, RotateCcwIcon, TriangleAlertIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'

export type GateState = 'idle' | 'checking' | 'right' | 'wrong' | 'failed'

/**
 * Trainings: under a question that must be answered correctly to go on. "Check answer" asks
 * the server (which keeps the answer key); a wrong answer can be changed and checked again.
 */
export function GateCheck({
  state,
  answered,
  hasMore,
  onCheck,
}: {
  state: GateState
  answered: boolean
  /** More questions follow, which open once this one is right. */
  hasMore: boolean
  onCheck: () => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-3">
        {state === 'right' ? null : (
          <Button
            type="button"
            variant="outline"
            disabled={!answered || state === 'checking'}
            onClick={onCheck}
          >
            {state === 'checking' ? (
              <Loader2Icon className="animate-spin" aria-hidden="true" />
            ) : state === 'wrong' ? (
              <RotateCcwIcon aria-hidden="true" />
            ) : null}
            Check answer
          </Button>
        )}
        <p role="status" className="m-0 text-sm font-semibold">
          {state === 'right' ? (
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
      </div>
      {state !== 'right' ? (
        <p className="m-0 text-xs text-muted-foreground">
          {hasMore
            ? 'Answer this correctly to see the next questions.'
            : 'Answer this correctly to submit.'}
        </p>
      ) : null}
    </div>
  )
}
