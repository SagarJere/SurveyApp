import { ArrowRightIcon, CheckCircle2Icon, Loader2Icon } from 'lucide-react'
import { useState } from 'react'

import { RichText } from '@/components/rich-text'
import { Button } from '@/components/ui/button'
import type { RichDoc } from '@/lib/rich-doc'

/** The start page as the form receives it: details are already worked out as text. */
export interface FormStartPage {
  text: string
  /** The rich-text editor's document (older start pages have text only). */
  doc?: RichDoc | null
  /** e.g. "6 questions", "About 15 minutes", "Pass mark 80%". */
  details: string[]
  requireAck: boolean
  ackLabel: string
  /** Already confirmed (they can still read it again). */
  acknowledged: boolean
  /** Record the confirmation (the server in a real survey). Throw to stay on the page. */
  onAcknowledge?: () => Promise<void> | void
}

const ACCENT_BUTTON =
  'bg-(--survey-accent) text-(--survey-accent-foreground) hover:bg-(--survey-accent) hover:brightness-110'

/** Before the first question: instructions, details, an optional confirmation, and Start. */
export function StartScreen({ page, onStart }: { page: FormStartPage; onStart: () => void }) {
  const [ticked, setTicked] = useState(page.acknowledged)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const needsTick = page.requireAck && !ticked

  const start = async () => {
    if (needsTick) return
    if (page.requireAck && !page.acknowledged && page.onAcknowledge) {
      setSaving(true)
      setFailed(false)
      try {
        await page.onAcknowledge()
      } catch {
        setFailed(true)
        return
      } finally {
        setSaving(false)
      }
    }
    onStart()
  }

  return (
    <div className="flex flex-col gap-5 px-6 py-6 @max-[640px]:px-4.5">
      <h2 className="m-0 font-heading text-xl font-semibold">Before you start</h2>
      {page.text.trim() ? <RichText doc={page.doc} text={page.text} headingLevel={3} /> : null}
      {page.details.length ? (
        <ul
          aria-label="Details"
          className="m-0 flex list-none flex-wrap gap-2 p-0 text-sm font-semibold"
        >
          {page.details.map((detail) => (
            <li key={detail} className="rounded-full bg-muted px-3 py-1.5">
              {detail}
            </li>
          ))}
        </ul>
      ) : null}
      {page.requireAck ? (
        page.acknowledged ? (
          <p className="m-0 flex items-center gap-2 text-sm font-semibold text-success">
            <CheckCircle2Icon className="size-4" aria-hidden="true" />
            You confirmed these instructions.
          </p>
        ) : (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-muted/50 p-3.5 text-sm font-semibold has-[:checked]:border-(--survey-accent)">
            <input
              type="checkbox"
              className="mt-0.5 size-4.5 shrink-0 accent-(--survey-accent)"
              checked={ticked}
              onChange={(event) => {
                setTicked(event.target.checked)
              }}
            />
            {page.ackLabel || 'I have read and understood the instructions'}
          </label>
        )
      ) : null}
      {failed ? (
        <p role="alert" className="m-0 text-sm font-semibold text-warn">
          We couldn&apos;t record your confirmation. Check your connection and try again.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          className={ACCENT_BUTTON}
          disabled={needsTick || saving}
          onClick={() => void start()}
        >
          {saving ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : null}
          Start
          <ArrowRightIcon aria-hidden="true" />
        </Button>
        {needsTick ? (
          <span className="text-sm text-muted-foreground">Tick the box above to start.</span>
        ) : null}
      </div>
    </div>
  )
}
