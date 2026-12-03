/** Start page and section instructions: builder, form, and the respondent page. */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as respondApi from '@/features/respond/api'
import type { RespondentSurvey } from '@/features/respond/api'
import { SurveyForm } from '@/features/respond/form/SurveyForm'
import type { FormStartPage } from '@/features/respond/form/StartScreen'
import type { Draft } from '@/features/survey-logic/types'
import * as surveysApi from '@/features/surveys/api'
import { TEST_USERS } from '@/test/auth'
import { lastSavedDraft, mockBuilderApi, pulseDraft, SURVEY_ID } from '@/test/builder'
import { fakeMedia } from '@/test/media'
import { renderRoute } from '@/test/render'
import { mockRespondDefaults } from '@/test/respond'

import { startDetails } from './details'

function draft(): Draft {
  return {
    title: 'Fire safety basics',
    description: '',
    settings: {
      layout: 'all',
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
      {
        key: 's1',
        title: 'Preventing fires',
        description: '',
        condition: null,
        instructions: { text: 'Watch for **three** steps.', placement: 'before_video' },
      },
      {
        key: 's2',
        title: 'Evacuation',
        description: '',
        condition: null,
        instructions: { text: '- Answer from the video', placement: 'before_questions' },
      },
    ],
    questions: [
      {
        key: 'q1',
        section_key: 's1',
        type: 'short',
        text: 'What should you do first?',
        help: '',
        required: false,
        options: [],
        config: {},
        condition: null,
      },
      {
        key: 'q2',
        section_key: 's2',
        type: 'short',
        text: 'Where is the assembly point?',
        help: '',
        required: false,
        options: [],
        config: {},
        condition: null,
      },
    ],
  }
}

const PAGE: FormStartPage = {
  text: 'Please read carefully.\n\n- Watch each video\n- Then answer',
  details: ['2 questions', 'Pass mark 80%'],
  requireAck: true,
  ackLabel: 'I have read the instructions',
  acknowledged: false,
}

beforeEach(() => {
  mockRespondDefaults()
})

describe('start page details', () => {
  it('lists only the chosen details that apply', () => {
    const facts = {
      questions: 6,
      videoSeconds: [300, 240],
      passMark: 80,
      retakes: 'limit' as const,
      maxAttempts: 3,
      dueDate: '2026-11-16',
    }
    expect(
      startDetails(['questions', 'time', 'videos', 'pass_mark', 'attempts', 'due_date'], facts),
    ).toEqual([
      '6 questions',
      'About 11 minutes',
      '2 videos',
      'Pass mark 80%',
      'Up to 3 attempts',
      expect.stringMatching(/^Due /),
    ])
    expect(
      startDetails(['time', 'pass_mark', 'videos'], {
        ...facts,
        videoSeconds: [null],
        passMark: null,
      }),
    ).toEqual(['About 2 minutes plus videos', '1 video'])
  })
})

describe('the start page in the form', () => {
  it('shows instructions and details, needs the tick, records it, then opens the questions', async () => {
    const user = userEvent.setup()
    const onAcknowledge = vi.fn()
    render(
      <SurveyForm
        survey={draft()}
        assets={() => null}
        onSubmit={vi.fn()}
        startPage={{ ...PAGE, onAcknowledge }}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Before you start' })).toBeInTheDocument()
    expect(screen.getByText('Watch each video')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Details' })).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: /What should you do first/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()

    await user.click(screen.getByRole('checkbox', { name: 'I have read the instructions' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(onAcknowledge).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: /What should you do first/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'View instructions' }))
    expect(screen.getByRole('heading', { name: 'Before you start' })).toBeInTheDocument()
  })

  it('stays on the page when the confirmation could not be saved', async () => {
    const user = userEvent.setup()
    render(
      <SurveyForm
        survey={draft()}
        assets={() => null}
        onSubmit={vi.fn()}
        startPage={{
          ...PAGE,
          onAcknowledge: () => Promise.reject(new Error('offline')),
        }}
      />,
    )
    await user.click(screen.getByRole('checkbox', { name: 'I have read the instructions' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't record your confirmation/)
    expect(screen.queryByRole('heading', { name: /What should you do first/ })).toBeNull()
  })

  it('goes straight to the questions for someone who started before', () => {
    render(
      <SurveyForm
        survey={draft()}
        assets={() => null}
        onSubmit={vi.fn()}
        startPage={{ ...PAGE, acknowledged: true }}
        initiallyStarted
      />,
    )
    expect(screen.getByRole('heading', { name: /What should you do first/ })).toBeInTheDocument()
  })
})

describe('section instructions in the form', () => {
  it('shows them before the video, or before the questions once the video has ended', () => {
    render(
      <SurveyForm
        survey={draft()}
        assets={() => null}
        onSubmit={vi.fn()}
        videos={{
          s1: { url: 'https://v.example/1.mp4', allow_seek: false, allow_speed: false },
          s2: { url: 'https://v.example/2.mp4', allow_seek: false, allow_speed: false },
        }}
      />,
    )
    const first = screen.getByRole('complementary', { name: 'Instructions: Preventing fires' })
    expect(first).toHaveTextContent('Watch for three steps.')
    expect(within(first).getByText('three').tagName).toBe('STRONG')
    // Section 2's instructions wait for its video.
    expect(screen.queryByRole('complementary', { name: 'Instructions: Evacuation' })).toBeNull()

    fakeMedia(screen.getByLabelText<HTMLVideoElement>('Video: Evacuation'), 60).end()
    expect(
      screen.getByRole('complementary', { name: 'Instructions: Evacuation' }),
    ).toHaveTextContent('Answer from the video')
  })
})

describe('in the builder', () => {
  it('sets up the start page on the Settings tab', async () => {
    const user = userEvent.setup()
    const { saveDraft } = mockBuilderApi(pulseDraft())
    renderRoute(`/admin/surveys/${SURVEY_ID}/edit?tab=settings`, { user: TEST_USERS.hr })

    await user.click(await screen.findByRole('switch', { name: 'Show a start page' }))
    const box = screen.getByRole('textbox', { name: 'Instructions' })
    await user.click(box)
    await user.keyboard('Takes 5 minutes.')
    await user.keyboard('{Control>}a{/Control}')
    await user.click(screen.getByRole('button', { name: 'Bold' }))
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
    // Surveys only offer the details that apply to surveys.
    expect(screen.queryByRole('checkbox', { name: 'Pass mark' })).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: 'About how long it takes' }))
    await user.click(screen.getByRole('switch', { name: /Ask them to confirm/ }))

    await waitFor(
      () => {
        expect(lastSavedDraft(saveDraft).settings.start_page).toEqual({
          enabled: true,
          text: 'Takes 5 minutes.',
          doc: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Takes 5 minutes.', marks: [{ type: 'bold' }] }],
              },
            ],
          },
          details: ['questions', 'videos', 'pass_mark', 'attempts', 'due_date'],
          require_ack: true,
          ack_label: 'I have read and understood the instructions',
        })
      },
      { timeout: 3000 },
    )
  })

  it('adds instructions to a section, placed before or after its video', async () => {
    const user = userEvent.setup()
    const base = pulseDraft()
    base.sections[0] = {
      ...base.sections[0]!,
      video: {
        source: 'link',
        url: 'https://v.example/1.mp4',
        allow_seek: false,
        allow_speed: false,
      },
    }
    const { saveDraft } = mockBuilderApi(base, { kind: 'training' })
    vi.spyOn(surveysApi, 'listVideos').mockResolvedValue([])
    renderRoute(`/admin/surveys/${SURVEY_ID}/edit`, { user: TEST_USERS.hr })

    await user.click(
      await screen.findByRole('button', { name: 'Add instructions to Your work setup' }),
    )
    const panel = screen.getByRole('group', { name: 'Instructions for Your work setup' })
    await user.click(
      within(panel).getByRole('textbox', { name: 'Instructions for Your work setup' }),
    )
    await user.keyboard('Watch closely.')
    await user.click(within(panel).getByRole('radio', { name: /Before the questions/ }))

    await waitFor(
      () => {
        expect(lastSavedDraft(saveDraft).sections[0]?.instructions).toMatchObject({
          text: 'Watch closely.',
          placement: 'before_questions',
        })
      },
      { timeout: 3000 },
    )
  })
})

describe('on the respondent page', () => {
  it('records the confirmation on the server before starting', async () => {
    const user = userEvent.setup()
    const content = draft()
    const survey: RespondentSurvey = {
      survey_id: SURVEY_ID,
      kind: 'survey',
      version_no: 1,
      ...content,
      settings: {
        ...content.settings,
        start_page: {
          enabled: true,
          text: 'Read me.',
          details: ['questions'],
          require_ack: true,
          ack_label: 'I have read the instructions',
        },
      },
      assets: {},
      videos: {},
      video_progress: {},
      participation: {
        status: 'not_started',
        answers: {},
        can_edit: false,
        can_respond_again: false,
        draft_updated: false,
        acknowledged_at: null,
      },
    }
    vi.spyOn(respondApi, 'getRespondentSurvey').mockResolvedValue(survey)
    const acknowledge = vi
      .spyOn(respondApi, 'acknowledgeInstructions')
      .mockResolvedValue('2026-12-03T10:00:00Z')
    renderRoute(`/s/${SURVEY_ID}`, { user: TEST_USERS.employee })

    expect(await screen.findByText('2 questions')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'I have read the instructions' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(acknowledge).toHaveBeenCalledWith(SURVEY_ID)
    expect(
      await screen.findByRole('heading', { name: /What should you do first/ }),
    ).toBeInTheDocument()
  })
})

describe('the rich-text editor', () => {
  it('opens older instructions as formatted text and offers every formatting button', async () => {
    const base = pulseDraft()
    base.sections[0] = {
      ...base.sections[0]!,
      instructions: { text: 'Read **this**\n\n- One\n- Two', placement: 'before_video' },
    }
    // A new save time makes the builder load this draft, not one kept from a test before.
    mockBuilderApi(base, { draft_updated_at: '2026-11-03T09:00:00.000000+00:00' })
    renderRoute(`/admin/surveys/${SURVEY_ID}/edit`, { user: TEST_USERS.hr })

    const box = await screen.findByRole('textbox', { name: 'Instructions for Your work setup' })
    expect((await within(box).findByText('this')).tagName).toBe('STRONG')
    expect(within(box).getAllByRole('listitem')).toHaveLength(2)
    const toolbar = screen.getByRole('toolbar', { name: /formatting/ })
    expect(
      within(toolbar)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Bold', 'Italic', 'Underline', 'Heading', 'Bullet list', 'Numbered list', 'Link'])
  })

  it('only accepts http(s) links', async () => {
    const user = userEvent.setup()
    const base = pulseDraft()
    base.sections[0] = {
      ...base.sections[0]!,
      instructions: { text: 'Policy', placement: 'before_video' },
    }
    const { saveDraft } = mockBuilderApi(base, {
      draft_updated_at: '2026-11-03T10:00:00.000000+00:00',
    })
    renderRoute(`/admin/surveys/${SURVEY_ID}/edit`, { user: TEST_USERS.hr })

    await user.click(
      await screen.findByRole('textbox', { name: 'Instructions for Your work setup' }),
    )
    await user.keyboard('{Control>}a{/Control}')
    await user.click(screen.getByRole('button', { name: 'Link' }))
    const address = screen.getByLabelText('Link address')
    await user.type(address, 'javascript:alert(1)')
    expect(screen.getByText('Links must start with http:// or https://')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    await user.clear(address)
    await user.type(address, 'https://intranet.example/policy{Enter}')

    await waitFor(
      () => {
        const doc = lastSavedDraft(saveDraft).sections[0]?.instructions?.doc
        expect(JSON.stringify(doc)).toContain('"href":"https://intranet.example/policy"')
      },
      { timeout: 3000 },
    )
  })
})
