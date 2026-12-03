import type { ReactNode } from 'react'

import type { RichDoc, RichMark, RichNode } from '@/lib/rich-doc'
import { cn } from '@/lib/utils'

import { FormattedText } from './formatted-text'

const SAFE_HREF = /^https?:\/\//i

function withMarks(text: string, marks: RichMark[] | undefined, key: number): ReactNode {
  let out: ReactNode = text
  for (const mark of marks ?? []) {
    if (mark.type === 'bold') out = <strong>{out}</strong>
    else if (mark.type === 'italic') out = <em>{out}</em>
    else if (mark.type === 'underline') out = <u>{out}</u>
    else if (SAFE_HREF.test(mark.attrs.href)) {
      out = (
        <a
          href={mark.attrs.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-(--survey-accent,var(--color-primary)) underline underline-offset-2 dark:brightness-150"
        >
          {out}
        </a>
      )
    }
  }
  return <span key={key}>{out}</span>
}

function render(nodes: RichNode[] | undefined, level: 2 | 3 | 4): ReactNode[] {
  const Heading = `h${String(level)}` as 'h2' | 'h3' | 'h4'
  return (nodes ?? []).map((node, i) => {
    switch (node.type) {
      case 'text':
        return withMarks(node.text, node.marks, i)
      case 'hardBreak':
        return <br key={i} />
      case 'paragraph':
        return (
          <p key={i} className="m-0 min-h-[1lh]">
            {render(node.content, level)}
          </p>
        )
      case 'heading':
        return (
          <Heading key={i} className="m-0 font-heading text-base font-semibold">
            {render(node.content, level)}
          </Heading>
        )
      case 'bulletList':
        return (
          <ul key={i} className="m-0 flex list-disc flex-col gap-1 pl-5">
            {render(node.content, level)}
          </ul>
        )
      case 'orderedList':
        return (
          <ol
            key={i}
            start={node.attrs?.start ?? 1}
            className="m-0 flex list-decimal flex-col gap-1 pl-5"
          >
            {render(node.content, level)}
          </ol>
        )
      case 'listItem':
        return (
          <li key={i} className="[&>p]:m-0">
            {render(node.content, level)}
          </li>
        )
      default:
        return null // anything else is never stored (the server removes it)
    }
  })
}

/**
 * Instructions from the rich-text editor, rendered as React elements (no HTML). Older
 * instructions without a document fall back to the plain "- bullet / **bold**" format.
 */
export function RichText({
  doc,
  text,
  className,
  headingLevel = 3,
}: {
  doc?: RichDoc | null
  text: string
  className?: string
  /** Heading level for the instructions' own headings, so the page outline stays in order. */
  headingLevel?: 2 | 3 | 4
}) {
  if (!doc) return <FormattedText text={text} className={className} />
  return (
    <div className={cn('flex flex-col gap-2.5 break-words', className)}>
      {render(doc.content, headingLevel)}
    </div>
  )
}
