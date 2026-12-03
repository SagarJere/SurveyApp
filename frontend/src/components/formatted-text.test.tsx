import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { parseText } from '@/lib/parse-text'

import { FormattedText } from './formatted-text'

describe('instructions formatting', () => {
  it('splits paragraphs and bullet lists', () => {
    expect(
      parseText('Welcome.\nRead this first.\n\n- One\n* Two\n• Three\nAfter the list\n\n\nEnd'),
    ).toEqual([
      { kind: 'paragraph', lines: ['Welcome.', 'Read this first.'] },
      { kind: 'list', items: ['One', 'Two', 'Three'] },
      { kind: 'paragraph', lines: ['After the list'] },
      { kind: 'paragraph', lines: ['End'] },
    ])
    expect(parseText('  \n\n ')).toEqual([])
  })

  it('makes **text** bold and never renders HTML', () => {
    const { container } = render(
      <FormattedText text={'Watch **every** video.\n- <b>not bold</b> **bold**'} />,
    )
    expect(container.querySelectorAll('strong')).toHaveLength(2)
    expect(container.querySelector('b')).toBeNull()
    expect(container).toHaveTextContent('<b>not bold</b> bold')
  })
})
