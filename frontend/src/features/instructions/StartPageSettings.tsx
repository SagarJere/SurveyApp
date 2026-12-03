import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useBuilderStore } from '@/features/builder/store'
import { Panel, SettingRow } from '@/features/settings/SettingsTab'
import type { StartDetail, StartPage } from '@/features/survey-logic/types'

import {
  DETAIL_LABELS,
  FORMATTING_HINT,
  MAX_INSTRUCTIONS,
  NEW_START_PAGE,
  TRAINING_DETAILS,
} from './constants'

/** Settings tab: the page shown before the first question. */
export function StartPageSettings() {
  const page = useBuilderStore((s) => s.draft.settings.start_page) ?? null
  const update = useBuilderStore((s) => s.updateSettings)
  const training = useBuilderStore((s) => s.kind === 'training')
  const set = (patch: Partial<StartPage>) => {
    update({ start_page: { ...(page ?? NEW_START_PAGE), ...patch } })
  }
  const details = (Object.keys(DETAIL_LABELS) as StartDetail[]).filter(
    (d) => training || !TRAINING_DETAILS.has(d),
  )

  return (
    <Panel
      title="Start page"
      description="A page people see before the first question, with your instructions and the key details."
    >
      <div className="mt-2">
        <Switch
          checked={page?.enabled ?? false}
          label="Show a start page"
          onCheckedChange={(enabled) => {
            set({ enabled })
          }}
        />
      </div>
      {page?.enabled ? (
        <div className="mt-2 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="start-page-text" className="text-sm font-semibold">
              Instructions
            </label>
            <Textarea
              id="start-page-text"
              rows={6}
              maxLength={MAX_INSTRUCTIONS}
              placeholder={
                training
                  ? 'For example: Watch each video to the end. Its questions appear afterwards.'
                  : 'For example: Your answers help us plan next year. It takes about 5 minutes.'
              }
              value={page.text}
              aria-describedby="start-page-hint"
              onChange={(event) => {
                set({ text: event.target.value })
              }}
            />
            <p id="start-page-hint" className="m-0 text-xs text-muted-foreground">
              {FORMATTING_HINT}
            </p>
          </div>

          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Details to show</legend>
            <p className="mt-0 mb-2 text-xs text-muted-foreground">
              Worked out for you, and only shown when they apply (for example, no pass mark is shown
              if there isn&apos;t one).
            </p>
            <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {details.map((detail) => (
                <label key={detail} className="flex min-h-9 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={page.details.includes(detail)}
                    onChange={(event) => {
                      set({
                        details: event.target.checked
                          ? details.filter((d) => d === detail || page.details.includes(d))
                          : page.details.filter((d) => d !== detail),
                      })
                    }}
                  />
                  {DETAIL_LABELS[detail]}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <SettingRow
              label="Ask them to confirm they've read it"
              description="A tick box must be ticked before Start. Pulse records when each person confirmed (shown in the completion report)."
              checked={page.require_ack}
              onChange={(require_ack) => {
                set({ require_ack })
              }}
            />
            {page.require_ack ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="start-page-ack" className="text-sm font-semibold">
                  Tick box text
                </label>
                <Input
                  id="start-page-ack"
                  maxLength={200}
                  value={page.ack_label}
                  onChange={(event) => {
                    set({ ack_label: event.target.value })
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </Panel>
  )
}
