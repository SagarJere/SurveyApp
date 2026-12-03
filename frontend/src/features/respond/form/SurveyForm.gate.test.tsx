/** Trainings: questions that must be answered correctly before going on. */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, type Mock } from 'vitest'

import type { Draft, Layout, Question, QuestionType } from '@/features/survey-logic/types'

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

/** q1 must be answered correctly; q2 follows in the same section, q3 in the next. */
function training(layout: Layout, firstType: QuestionType = 'single'): Draft {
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
      question('q1', 'What should you do first?', { type: firstType, must_be_correct: true }),
      question('q2', 'Where is the assembly point?'),
      question('q3', 'Any feedback?', { section_key: 's2', type: 'short', options: [] }),
    ],
  }
}

type Checker = Mock<(key: string, answer: unknown) => boolean>

/** Right answers: "q1-a" for single choice, exactly ["q1-a"] for checkboxes. */
const rightAnswer = (_key: string, answer: unknown) =>
  answer === 'q1-a' || (Array.isArray(answer) && answer.length === 1 && answer[0] === 'q1-a')

function renderForm(
  layout: Layout,
  firstType: QuestionType = 'single',
  check: Checker = vi.fn(rightAnswer),
) {
  render(
    <SurveyForm
      survey={training(layout, firstType)}
      assets={() => null}
      onSubmit={vi.fn()}
      checkAnswer={check}
    />,
  )
  return { check }
}

const heading = (text: RegExp) => screen.queryByRole('heading', { name: text })

describe('must answer correctly to continue', () => {
  it('single choice is checked as soon as an option is picked (all on one page)', async () => {
    const user = userEvent.setup()
    const { check } = renderForm('all')

    expect(screen.queryByRole('button', { name: 'Check answer' })).toBeNull()
    expect(screen.getByText('Pick the correct answer to continue.')).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeNull()
    expect(heading(/Any feedback/)).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'q1 wrong' }))
    expect(check).toHaveBeenLastCalledWith('q1', 'q1-b')
    expect(await screen.findByText('Not quite, try again.')).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    expect(await screen.findByText('Correct')).toBeInTheDocument()
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
    expect(heading(/Any feedback/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit response' })).toBeEnabled()
  })

  it('one question at a time: a single choice opens Next once it is right', async () => {
    const user = userEvent.setup()
    renderForm('step')

    await user.click(screen.getByRole('radio', { name: 'q1 wrong' }))
    await screen.findByText('Not quite, try again.')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(screen.getByText('Answer correctly to continue')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    await screen.findByText('Correct')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
  })

  it('checkboxes are checked when Next is pressed, and a wrong answer stays put', async () => {
    const user = userEvent.setup()
    const { check } = renderForm('step', 'multi')

    expect(screen.getByText('Your answer is checked when you press Next.')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'q1 right' }))
    await user.click(screen.getByRole('checkbox', { name: 'q1 wrong' }))
    expect(check).not.toHaveBeenCalled() // still ticking
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(check).toHaveBeenLastCalledWith('q1', ['q1-a', 'q1-b'])
    expect(await screen.findByText('Not quite, try again.')).toBeInTheDocument()
    expect(heading(/What should you do first/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()

    await user.click(screen.getByRole('checkbox', { name: 'q1 wrong' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(
      await screen.findByRole('heading', { name: /Where is the assembly point/ }),
    ).toBeVisible()
  })

  it('one section per page: Next checks the page before moving on', async () => {
    const user = userEvent.setup()
    renderForm('section', 'multi')

    expect(heading(/Where is the assembly point/)).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: 'q1 right' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Correct')).toBeInTheDocument()
    // It stays on the page: the rest of it just opened.
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('heading', { name: /Any feedback/ })).toBeVisible()
  })

  it('all on one page: checkboxes are checked on moving on, or on Submit', async () => {
    const user = userEvent.setup()
    const { check } = renderForm('all', 'multi')

    expect(
      screen.getByText('Your answer is checked when you move on to the next question.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'q1 right' }))
    expect(check).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Submit response' }))
    expect(check).toHaveBeenLastCalledWith('q1', ['q1-a'])
    // Right, but it opened questions they haven't seen, so it doesn't submit yet.
    expect(
      await screen.findByRole('heading', { name: /Where is the assembly point/ }),
    ).toBeVisible()
  })

  it('says so when the answer could not be checked, and Next tries again', async () => {
    const user = userEvent.setup()
    const check: Checker = vi.fn(() => {
      throw new Error('offline')
    })
    renderForm('step', 'single', check)
    await user.click(screen.getByRole('radio', { name: 'q1 right' }))
    expect(await screen.findByText("We couldn't check your answer. Try again.")).toBeInTheDocument()
    check.mockImplementation(rightAnswer)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(
      await screen.findByRole('heading', { name: /Where is the assembly point/ }),
    ).toBeVisible()
  })

  it('surveys (no checker) never block', () => {
    render(<SurveyForm survey={training('all')} assets={() => null} onSubmit={vi.fn()} />)
    expect(heading(/Where is the assembly point/)).toBeInTheDocument()
    expect(screen.queryByText(/Pick the correct answer/)).toBeNull()
  })
})
