/**
 * Instructions written by HR, with light formatting and no HTML:
 * blank lines separate paragraphs, lines starting with "- ", "* " or "• " are bullets,
 * and **double asterisks** make text bold.
 */
export type TextBlock = { kind: 'paragraph'; lines: string[] } | { kind: 'list'; items: string[] }

const BULLET = /^\s*(?:[-*•])\s+/

export function parseText(text: string): TextBlock[] {
  const blocks: TextBlock[] = []
  // Blank lines separate blocks; inside one, bullet lines and other lines group separately.
  for (const chunk of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    let current: TextBlock | null = null
    for (const raw of chunk.split('\n')) {
      if (!raw.trim()) continue
      if (BULLET.test(raw)) {
        const item = raw.replace(BULLET, '').trim()
        if (current?.kind !== 'list') blocks.push((current = { kind: 'list', items: [] }))
        current.items.push(item)
      } else {
        if (current?.kind !== 'paragraph') blocks.push((current = { kind: 'paragraph', lines: [] }))
        current.lines.push(raw.trim())
      }
    }
  }
  return blocks
}
