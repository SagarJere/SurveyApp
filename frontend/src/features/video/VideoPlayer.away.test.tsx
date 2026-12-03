/** "Pause when the person looks away": clicks elsewhere, right-click, leaving, scrolling away. */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VideoPlayer, type VideoPlayerProps } from './VideoPlayer'

type Watcher = (entries: { intersectionRatio: number }[]) => void
let watchers: Watcher[] = []

beforeEach(() => {
  watchers = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Watcher) {
        watchers.push(callback)
      }
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** A playing video whose pause() really pauses it, plus a button elsewhere on the page. */
function playing(props: Partial<VideoPlayerProps> = {}) {
  render(
    <div>
      <button type="button">Elsewhere</button>
      <VideoPlayer
        src="https://videos.intranet/fire.mp4"
        title="Preventing fires"
        allowSeek={false}
        allowSpeed={false}
        pauseWhenAway
        completed={false}
        {...props}
      />
    </div>,
  )
  const video = screen.getByLabelText<HTMLVideoElement>('Video: Preventing fires')
  let paused = false
  Object.defineProperty(video, 'paused', { configurable: true, get: () => paused })
  const pause = vi.spyOn(video, 'pause').mockImplementation(() => {
    paused = true
    fireEvent.pause(video)
  })
  const play = () => {
    paused = false
    fireEvent.play(video)
  }
  return { video, pause, play }
}

const status = () => screen.getByRole('status')

describe('pause when the person looks away', () => {
  it('pauses on a click outside the video, and says why until they play again', () => {
    const { pause, play } = playing()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))

    expect(pause).toHaveBeenCalledTimes(1)
    expect(status()).toHaveTextContent(
      'Paused because you clicked outside the video. Press play to carry on.',
    )
    play()
    expect(status()).toHaveTextContent('')
  })

  it('ignores clicks on the video itself', () => {
    const { video, pause } = playing()
    fireEvent.pointerDown(video)
    expect(pause).not.toHaveBeenCalled()
  })

  it('pauses on a right-click and blocks the video menu', () => {
    const { video, pause } = playing()
    const opened = fireEvent.contextMenu(video)
    expect(opened).toBe(false) // the browser's menu was prevented
    expect(pause).toHaveBeenCalled()
    expect(status()).toHaveTextContent('Paused because you right-clicked the video.')
  })

  it('pauses when they switch tab, app or window', () => {
    const { pause, play } = playing()

    fireEvent.blur(window)
    expect(pause).toHaveBeenCalledTimes(1)
    expect(status()).toHaveTextContent('switched to another tab, app or window')

    play()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    fireEvent(document, new Event('visibilitychange'))
    expect(pause).toHaveBeenCalledTimes(2)
    visibility.mockRestore()
  })

  it('pauses when less than half of the video is on screen', () => {
    const { pause } = playing()
    act(() => {
      watchers.at(-1)?.([{ intersectionRatio: 0.8 }])
    })
    expect(pause).not.toHaveBeenCalled()
    act(() => {
      watchers.at(-1)?.([{ intersectionRatio: 0.3 }])
    })
    expect(pause).toHaveBeenCalledTimes(1)
    expect(status()).toHaveTextContent('Paused because the video scrolled out of view.')
  })

  it('does nothing once the video has been watched, or when the setting is off', () => {
    for (const props of [{ completed: true }, { pauseWhenAway: false }]) {
      const { video, pause } = playing(props)
      fireEvent.pointerDown(screen.getAllByRole('button', { name: 'Elsewhere' }).at(-1)!)
      fireEvent.blur(window)
      expect(fireEvent.contextMenu(video)).toBe(true)
      expect(pause).not.toHaveBeenCalled()
      expect(screen.queryByText(/pauses if you click elsewhere/)).toBeNull()
      document.body.innerHTML = ''
    }
  })
})
