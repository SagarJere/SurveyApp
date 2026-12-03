import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { RichDoc } from '@/lib/rich-doc'
import { textToDoc } from '@/lib/rich-doc'

import { RichText } from './rich-text'

const DOC: RichDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Before you start' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Read ', marks: [{ type: 'italic' }] },
        { type: 'text', text: 'all', marks: [{ type: 'bold' }, { type: 'underline' }] },
        { type: 'hardBreak' },
        {
          type: 'text',
          text: 'policy',
          marks: [{ type: 'link', attrs: { href: 'https://intra/p' } }],
        },
        { type: 'text', text: ' bad', marks: [{ type: 'link', attrs: { href: 'javascript:x' } }] },
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 2 },
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Two' }] }],
        },
      ],
    },
  ],
}

describe('RichText', () => {
  it('renders the allowed formatting as elements, with safe links only', () => {
    render(<RichText doc={DOC} text="" headingLevel={2} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Before you start' })).toBeInTheDocument()
    expect(screen.getByText('all').closest('strong')).not.toBeNull()
    expect(screen.getByText('all').closest('u')).not.toBeNull()
    expect(screen.getByText('Read').closest('em')).not.toBeNull()
    const link = screen.getByRole('link', { name: 'policy' })
    expect(link).toHaveAttribute('href', 'https://intra/p')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.queryByRole('link', { name: /bad/ })).toBeNull()
    expect(screen.getByRole('list')).toHaveAttribute('start', '2')
  })

  it('falls back to the older plain format', () => {
    render(<RichText text={'Hello **there**\n\n- One'} />)
    expect(screen.getByText('there').tagName).toBe('STRONG')
    expect(screen.getByRole('listitem')).toHaveTextContent('One')
  })

  it('converts the older plain format into an editor document', () => {
    expect(textToDoc('A **b**\nc\n\n- d')).toEqual({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'A ' },
            { type: 'text', text: 'b', marks: [{ type: 'bold' }] },
            { type: 'hardBreak' },
            { type: 'text', text: 'c' },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'd' }] }],
            },
          ],
        },
      ],
    })
  })
})
