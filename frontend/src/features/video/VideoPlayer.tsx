import { CheckIcon, FastForwardIcon, PauseIcon, TriangleAlertIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { apiUrl } from '@/lib/env'
import { cn } from '@/lib/utils'

/** Report progress at least this often (seconds of new viewing). */
const REPORT_EVERY_SECONDS = 10
/** Seeking this far past the furthest point is "skipping ahead" (allows for rounding). */
const SEEK_TOLERANCE_SECONDS = 1
/** "Pause when the person looks away": less than this share of the video on screen. */
const MIN_VISIBLE = 0.5

const AWAY_MESSAGES = {
  click: 'Paused because you clicked outside the video.',
  menu: 'Paused because you right-clicked the video.',
  left: 'Paused because you switched to another tab, app or window.',
  scrolled: 'Paused because the video scrolled out of view.',
} as const
type AwayReason = keyof typeof AWAY_MESSAGES

export interface VideoPlayerProps {
  /** The video's address: a signed /api/files/videos link, or an internal-server link. */
  src: string
  /** Names the player for screen readers, e.g. the section title. */
  title: string
  allowSeek: boolean
  allowSpeed: boolean
  /**
   * Until it has been watched to the end: pause when the person clicks or taps outside the
   * video, right-clicks it, switches tab, app or window, or scrolls it out of view.
   */
  pauseWhenAway?: boolean
  /** Already finished once: they may move around freely now. */
  completed: boolean
  /** Where they got to last time (seconds). */
  startAt?: number
  /** The furthest point reached so far (seconds), now and then while watching. */
  onProgress?: (furthestSeconds: number) => void
  /** Played to the end, with the furthest point reached (seconds). */
  onEnded?: (furthestSeconds: number) => void
  /** Preview only: lets HR skip the video. */
  onSkip?: () => void
}

/**
 * The browser's own player (keyboard and screen-reader friendly), with the creator's rules:
 * no skipping ahead past the furthest point watched, and a fixed playback speed, unless allowed.
 */
export function VideoPlayer({
  src,
  title,
  allowSeek,
  allowSpeed,
  pauseWhenAway = false,
  completed,
  startAt = 0,
  onProgress,
  onEnded,
  onSkip,
}: VideoPlayerProps) {
  const furthest = useRef(startAt)
  const reported = useRef(startAt)
  const [failed, setFailed] = useState(false)
  const [away, setAway] = useState<AwayReason | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const figureRef = useRef<HTMLElement>(null)
  const seekLocked = !allowSeek && !completed
  const guarded = pauseWhenAway && !completed

  useEffect(() => {
    const video = videoRef.current
    const figure = figureRef.current
    if (!guarded || !video || !figure) return
    const stop = (reason: AwayReason) => {
      if (video.paused || video.ended) return
      video.pause()
      setAway(reason)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !figure.contains(event.target)) stop('click')
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop('left')
    }
    const onBlur = () => {
      stop('left')
    }
    // Capture phase, so a click that's handled (and stopped) elsewhere still counts.
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              const fullScreen = document.fullscreenElement === video
              if (entry && entry.intersectionRatio < MIN_VISIBLE && !fullScreen) stop('scrolled')
            },
            { threshold: [0, MIN_VISIBLE, 1] },
          )
    observer?.observe(video)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      observer?.disconnect()
    }
  }, [guarded])
  const url = src.startsWith('/api/') ? apiUrl(src) : src

  const report = () => {
    if (furthest.current > reported.current) {
      reported.current = furthest.current
      onProgress?.(furthest.current)
    }
  }

  const notes = [
    seekLocked ? 'You can pause and rewind. Skipping ahead is off for this training.' : null,
    allowSpeed ? null : 'The playback speed is fixed.',
    guarded ? 'Keep watching: it pauses if you click elsewhere or leave.' : null,
  ].filter(Boolean)

  return (
    <figure ref={figureRef} className="m-0 flex flex-col gap-2">
      {failed ? (
        <div
          role="alert"
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl bg-muted p-4 text-center text-sm"
        >
          <TriangleAlertIcon className="size-6 text-warn" aria-hidden="true" />
          <p className="max-w-sm">
            This video can’t play here. If it’s on the company network, connect to the office
            network or VPN, then reload the page.
          </p>
        </div>
      ) : (
        // Training videos are uploaded or linked as plain files, without caption tracks.
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video
          ref={videoRef}
          className="aspect-video w-full rounded-xl bg-black"
          src={url}
          controls
          playsInline
          preload="metadata"
          disablePictureInPicture
          controlsList={allowSpeed ? 'nodownload' : 'nodownload noplaybackrate'}
          aria-label={`Video: ${title}`}
          onLoadedMetadata={(event) => {
            const video = event.currentTarget
            // Pick up where they left off (not right at the end).
            if (startAt > 0 && startAt < video.duration - 2) video.currentTime = startAt
          }}
          onTimeUpdate={(event) => {
            const video = event.currentTarget
            if (video.seeking) return
            if (video.currentTime > furthest.current) furthest.current = video.currentTime
            if (furthest.current - reported.current >= REPORT_EVERY_SECONDS) report()
          }}
          onSeeking={(event) => {
            const video = event.currentTarget
            if (seekLocked && video.currentTime > furthest.current + SEEK_TOLERANCE_SECONDS) {
              video.currentTime = furthest.current
            }
          }}
          onRateChange={(event) => {
            const video = event.currentTarget
            if (!allowSpeed && video.playbackRate !== 1) video.playbackRate = 1
          }}
          onPause={report}
          onPlay={() => {
            setAway(null)
          }}
          onContextMenu={(event) => {
            if (!guarded) return
            // No "Save video", "Loop" or picture-in-picture menu while it must be watched.
            event.preventDefault()
            if (!event.currentTarget.paused) {
              event.currentTarget.pause()
              setAway('menu')
            }
          }}
          onEnded={(event) => {
            const duration = event.currentTarget.duration
            if (Number.isFinite(duration)) furthest.current = Math.max(furthest.current, duration)
            report()
            onEnded?.(furthest.current)
          }}
          onError={() => {
            setFailed(true)
          }}
        />
      )}
      {guarded ? (
        <p
          role="status"
          className={cn(
            'm-0 flex items-center gap-1.5 text-sm font-semibold text-warn',
            !away && 'sr-only',
          )}
        >
          {away ? (
            <>
              <PauseIcon className="size-4 shrink-0" aria-hidden="true" />
              {AWAY_MESSAGES[away]} Press play to carry on.
            </>
          ) : null}
        </p>
      ) : null}
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {completed ? (
          <span className="inline-flex items-center gap-1 font-semibold text-success">
            <CheckIcon className="size-3.5" aria-hidden="true" />
            Watched
          </span>
        ) : null}
        {notes.map((note) => (
          <span key={note}>{note}</span>
        ))}
        {onSkip && !completed ? (
          <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={onSkip}>
            <FastForwardIcon aria-hidden="true" />
            Skip video
          </Button>
        ) : null}
      </figcaption>
    </figure>
  )
}
