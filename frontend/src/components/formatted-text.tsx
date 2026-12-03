import { Fragment, type ReactNode } from 'react'

import { parseText } from '@/lib/parse-text'
import { cn } from '@/lib/utils'

/** "**bold**" spans, everything else as plain text. */
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    )
}

export function FormattedText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2.5 break-words', className)}>
      {parseText(text).map((block, i) =>
        block.kind === 'list' ? (
          <ul key={i} className="m-0 flex list-disc flex-col gap-1 pl-5">
            {block.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="m-0">
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 ? <br /> : null}
                {inline(line)}
              </Fragment>
            ))}
          </p>
        ),
      )}
    </div>
  )
}
