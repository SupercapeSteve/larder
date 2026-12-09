import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

/** Matches the .sheet-closing / .backdrop-closing transitions in index.css. */
const EXIT_MS = 220
/** Drag further than this, or flick faster than this, and the sheet closes. */
const DISMISS_PX = 110
const DISMISS_VELOCITY = 0.55 // px per ms

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * iOS-style sheet behaviour shared by every bottom sheet and dialog:
 *
 * - `close()` plays the exit (slide down + fade) and then calls `onClose`.
 *   It runs on a timer, not `animationend`, so it still closes when motion is
 *   reduced and no animation runs. Further taps are ignored while closing.
 * - When `open` turns false from outside, the sheet stays mounted just long
 *   enough to animate out (`mounted`).
 * - The grabber can be dragged down to dismiss. Only the grabber: the panel is
 *   itself a scroller and dragging it would fight scrolling.
 */
export function useSheet(open: boolean, onClose: () => void) {
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const closingRef = useRef(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const track = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null)

  // Follow `open` from outside: mount at once, unmount after the exit plays.
  useEffect(() => {
    if (open) {
      closingRef.current = false
      setClosing(false)
      setDrag(null)
      setMounted(true)
      return
    }
    if (!mounted) return
    // Closed from inside: the exit has already played, so just go.
    if (closingRef.current) {
      setMounted(false)
      return
    }
    setClosing(true)
    const timer = window.setTimeout(() => setMounted(false), reducedMotion() ? 0 : EXIT_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const close = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    setClosing(true)
    setDrag(null)
    window.setTimeout(() => onCloseRef.current(), reducedMotion() ? 0 : EXIT_MS)
  }, [])

  const grabber = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (closingRef.current) return
      event.currentTarget.setPointerCapture(event.pointerId)
      track.current = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 }
      setDrag(0)
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const t = track.current
      if (!t) return
      const dt = Math.max(1, event.timeStamp - t.lastT)
      t.velocity = (event.clientY - t.lastY) / dt
      t.lastY = event.clientY
      t.lastT = event.timeStamp
      const dy = event.clientY - t.startY
      // Past the top it resists, like iOS, instead of lifting off the bottom.
      setDrag(dy >= 0 ? dy : -Math.sqrt(-dy) * 2)
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const t = track.current
      track.current = null
      if (!t) return
      const dy = event.clientY - t.startY
      if (dy > DISMISS_PX || (dy > 40 && t.velocity > DISMISS_VELOCITY)) close()
      else setDrag(null)
    },
    onPointerCancel() {
      track.current = null
      setDrag(null)
    },
  }

  let panelStyle: CSSProperties | undefined
  if (drag !== null && !closing) {
    panelStyle = { transform: `translateY(${drag}px)`, transition: 'none' }
  }

  return {
    mounted: open || mounted,
    closing,
    close,
    grabber,
    panelStyle,
    panelClass: closing ? 'sheet-closing' : drag === null ? 'sheet-settle' : '',
    backdropClass: closing ? 'backdrop-closing' : '',
  }
}

export function SheetGrabber(props: ReturnType<typeof useSheet>['grabber']) {
  return (
    <div {...props} className="sheet-grabber sm:hidden" aria-hidden>
      <span />
    </div>
  )
}
