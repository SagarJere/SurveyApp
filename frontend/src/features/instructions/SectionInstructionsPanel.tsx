import { FileTextIcon, PlusIcon, XIcon } from 'lucide-react'

import { Textarea } from '@/components/ui/textarea'
import { useBuilderStore } from '@/features/builder/store'
import type { Section, SectionInstructions } from '@/features/survey-logic/types'

import { FORMATTING_HINT, MAX_INSTRUCTIONS } from './constants'

const PLACEMENTS: { value: SectionInstructions['placement']; label: string }[] = [
  { value: 'before_video', label: 'Before the video' },
  { value: 'before_questions', label: 'Before the questions (after the video)' },
]

/** Instructions in a section, in the builder. With a video, HR picks before or after it. */
export function SectionInstructionsPanel({ section, label }: { section: Section; label: string }) {
  const update = useBuilderStore((s) => s.updateSection)
  const instructions = section.instructions ?? null
  const id = `instructions-${section.key}`
  const set = (patch: Partial<SectionInstructions> | null) => {
    update(section.key, {
      instructions:
        patch === null
          ? null
          : { ...(instructions ?? { text: '', placement: 'before_video' }), ...patch },
    })
  }

  if (!instructions) {
    return (
      <button
        type="button"
        className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed text-sm font-semibold text-muted-foreground hover:border-primary hover:text-primary-soft-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={() => {
          set({})
        }}
      >
        <PlusIcon className="size-4" aria-hidden="true" />
        Add instructions to {label}
      </button>
    )
  }

  return (
    <div
      className="mb-3 flex flex-col gap-2.5 rounded-xl border bg-card p-4"
      role="group"
      aria-label={`Instructions for ${label}`}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-2 font-semibold">
          <FileTextIcon className="size-4.5 text-primary" aria-hidden="true" />
          Instructions
        </label>
        <button
          type="button"
          className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Remove the instructions from ${label}`}
          onClick={() => {
            set(null)
          }}
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
      <Textarea
        id={id}
        rows={4}
        maxLength={MAX_INSTRUCTIONS}
        placeholder="For example: Watch for the three steps of the fire drill."
        value={instructions.text}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          set({ text: event.target.value })
        }}
      />
      <p id={`${id}-hint`} className="m-0 text-xs text-muted-foreground">
        {FORMATTING_HINT}
      </p>
      {section.video ? (
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1.5">
          <legend className="mb-1 text-sm font-semibold">Show them</legend>
          {PLACEMENTS.map((option) => (
            <label key={option.value} className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="radio"
                name={`${id}-placement`}
                className="accent-primary"
                checked={instructions.placement === option.value}
                onChange={() => {
                  set({ placement: option.value })
                }}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="m-0 text-xs text-muted-foreground">
          Shown at the top of this section, before its questions.
        </p>
      )}
    </div>
  )
}
