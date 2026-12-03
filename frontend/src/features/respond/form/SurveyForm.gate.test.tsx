/** Trainings: questions that must be answered correctly before going on. */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, type Mock } from 'vitest'

import type { Draft, Layout, Question } from '@/features/survey-logic/types'

import { SurveyForm } from './SurveyForm'

function question(key: string, text: string, overrides: Partial<Question> = {}): Question {
  return {
    key,
    section_key: 's1',
    type: 'single',
    text,
    help: '',
    required: false,
    options: [
      { key: `${key}-a`, label: `${key} right` },
      { key: `${key}-b`, label: `${key} wrong` },
    ],
    config: {},
    condition: null,
    ...overrides,
  }
}

function training(layout: Layout): Draft {
  return {
    title: 'Fire safety basics',
    description: '',
    settings: {
      layout,
      show_navigator: false,
      auto_next: false,
      one_response: true,
      allow_edit: false,
      anonymous: false,
      opens_at: null,
      closes_at: null,
    },
    theme: {
      cover: null,
      background_style: 'none',
      background: null,
      background_color: '#E8EEF3',
      blur: true,
      overlay: 25,
      accent: '#0E7A6A',
    },
    sections: [
      { key: 's1', title: 'Preventing fires', description: '', condition: null },
      { key: 's2', title: 'Wrap-up', description: '', condition: null },
    ],
    questions: [
      question('q1', 'What should you do first?', { must_be_correct: true }),
      question('q2', 'Where is the assembly point?'),
      question('q3', 'Any feedback?', { section_key: 's2', type: 'short', options: [] }),
    ],
  }
}

/** Answers "q1-a" are right; everything else is wrong. */
function renderForm(
  layout: Layout,
  check: Mock<(key: string, answer: unknown) => boolean> = vi.fn(
    (_key: string, answer: unknown) => answer === 'q1-a',
  ),
) {
  render(
    <SurveyForm
      survey={training(layout)}
      assets={() => null}
      onSubmit={vi.fn()}
      checkAnswer={check}
    />,
  )
  return { check }
}

const heading = (text: RegExp) => screen.queryByRole('heading', { name: text })

describe('must answer correctly to continue', () => {
  it('all on one page: later questions open only once the answer is right', async () => {
    const user = userEvent.setup()
    const { check } = renderForm('all')

    expect(heading(/Where is the assembly point/)).toBeNull()
    expect(heading(/Any feedback/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Submit response' })).toBeDisabled()
    expect(screen.getByText('Answer the question correctly to go on')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'q1 wrong' }))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(check).toHaveBeenLastCalledWith('q1', 'q1-b')
    expect(await screen.findByText('Not quite, try again.')).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    expect(screen.queryByText('Not quite, try again.')).toBeNull() // a new answer, unchecked
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findByText('Correct')).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
    expect(heading(/Any feedback/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit response' })).toBeEnabled()

    // Changing a correct answer closes the way again until it's checked.
    await user.click(screen.getByRole('radio', { name: 'q1 wrong' }))
    expect(heading(/Where is the assembly point/)).toBeNull()
  })

  it('one question at a time: Next waits for a correct answer', async () => {
    const user = userEvent.setup()
    renderForm('step')

    await user.click(screen.getByRole('radio', { name: 'q1 wrong' }))
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(screen.getByText('Answer correctly to continue')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    await screen.findByText('Correct')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
  })

  it('one section per page: the rest of the page and Next wait', async () => {
    const user = userEvent.setup()
    renderForm('section')

    expect(heading(/Where is the assembly point/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(
      await screen.findByRole('heading', { name: /Where is the assembly point/ }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('says so when the answer could not be checked', async () => {
    const user = userEvent.setup()
    renderForm(
      'all',
      vi.fn(() => {
        throw new Error('offline')
      }),
    )
    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    await user.click(screen.getByRole('button', { name: 'Check answer' }))
    expect(await screen.findByText("We couldn't check your answer. Try again.")).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeNull()
  })

  it('surveys (no checker) never block', () => {
    render(<SurveyForm survey={training('all')} assets={() => null} onSubmit={vi.fn()} />)
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check answer' })).toBeNull()
  })
})
