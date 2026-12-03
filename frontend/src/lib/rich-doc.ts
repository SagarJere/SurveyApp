/**
 * Rich-text instructions as the editor (Tiptap) saves them: a JSON document, never HTML.
 * The server keeps only these nodes and marks (backend/app/services/rich_text.py).
 */
import { parseText } from './parse-text'

export type RichMark =
  | { type: 'bold' }
  | { type: 'italic' }
  | { type: 'underline' }
  | { type: 'link'; attrs: { href: string } }

export type RichNode =
  | { type: 'text'; text: string; marks?: RichMark[] }
  | { type: 'hardBreak' }
  | { type: 'paragraph'; content?: RichNode[] }
  | { type: 'heading'; attrs?: { level: number }; content?: RichNode[] }
  | { type: 'bulletList'; content?: RichNode[] }
  | { type: 'orderedList'; attrs?: { start?: number }; content?: RichNode[] }
  | { type: 'listItem'; content?: RichNode[] }

export interface RichDoc {
  type: 'doc'
  content?: RichNode[]
}

/** "**bold**" spans of the older plain format, as text nodes. */
function inlineNodes(line: string): RichNode[] {
  return line
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? { type: 'text' as const, text: part.slice(2, -2), marks: [{ type: 'bold' as const }] }
        : { type: 'text' as const, text: part },
    )
}

/** Instructions written before the editor ("- bullets", "**bold**") as an editor document. */
export function textToDoc(text: string): RichDoc {
  return {
    type: 'doc',
    content: parseText(text).map((block) =>
      block.kind === 'list'
        ? {
            type: 'bulletList',
            content: block.items.map((item) => ({
              type: 'listItem',
              content: [{ type: 'paragraph', content: inlineNodes(item) }],
            })),
          }
        : {
            type: 'paragraph',
            content: block.lines.flatMap((line, i) => [
              ...(i > 0 ? [{ type: 'hardBreak' as const }] : []),
              ...inlineNodes(line),
            ]),
          },
    ),
  }
}
