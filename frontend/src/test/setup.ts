import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach } from 'vitest'

import { tokenStore } from '@/lib/token-store'

import { installMatchMedia, resetMatchMedia } from './match-media'

installMatchMedia()

// jsdom doesn't implement these; the builder scrolls cards into view and Radix menus use
// pointer capture.
Element.prototype.scrollIntoView = () => undefined
window.scrollTo = () => undefined
Element.prototype.hasPointerCapture = () => false
Element.prototype.setPointerCapture = () => undefined
Element.prototype.releasePointerCapture = () => undefined
// jsdom has no layout; the rich-text editor (ProseMirror) asks where text sits on screen.
const NO_RECT = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }
const rects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
Range.prototype.getClientRects = rects
Range.prototype.getBoundingClientRect = () => ({ ...NO_RECT, toJSON: () => NO_RECT })
Element.prototype.getClientRects = rects
document.elementFromPoint = () => null
// jsdom has no media playback: video elements exist, but load/play/pause do nothing here.
HTMLMediaElement.prototype.load = () => undefined
HTMLMediaElement.prototype.play = () => Promise.resolve()
HTMLMediaElement.prototype.pause = () => undefined
globalThis.ResizeObserver = class {
  observe() {
    return undefined
  }
  unobserve() {
    return undefined
  }
  disconnect() {
    return undefined
  }
}

beforeEach(() => {
  tokenStore.clear()
  window.localStorage.clear()
  resetMatchMedia()
  document.documentElement.className = ''
  document.documentElement.removeAttribute('style')
})

afterEach(() => {
  cleanup()
  toast.dismiss()
})
