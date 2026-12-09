/**
 * Keeps the app exactly the size of what's visible, keyboard included.
 *
 * iOS doesn't shrink the page when the keyboard opens. It shrinks the *visual*
 * viewport and then pans the page up to reveal the focused field, so the header
 * slides off the top, the add bar jumps, and dragging moves the whole app.
 *
 * Instead: the document never scrolls (see index.css), and #root is sized to
 * the visual viewport and moved by its pan offset. The add bar then sits right
 * on top of the keyboard, the header stays put, and sheets (which are fixed
 * inside #root) fit the space that's actually left.
 *
 * Publishes on <html>:
 *   --app-height      visible height in px
 *   --app-top         how far iOS has panned the page, in px
 *   data-keyboard     "open" while an on-screen keyboard covers part of the screen
 */

/** Anything smaller is browser chrome settling, not a keyboard. */
const KEYBOARD_MIN_PX = 120

export function startViewportFit(): void {
  const root = document.documentElement
  const viewport = window.visualViewport
  let frame = 0
  let lastHeight = -1
  let lastTop = -1

  function apply() {
    frame = 0
    // Pinch-zoom shrinks the visual viewport too. That isn't a keyboard, and
    // resizing the app under someone's fingers would be worse than useless.
    if (viewport && Math.abs(viewport.scale - 1) > 0.01) return
    const height = Math.round(viewport ? viewport.height : window.innerHeight)
    const top = Math.max(0, Math.round(viewport ? viewport.offsetTop : 0))
    if (height !== lastHeight) {
      root.style.setProperty('--app-height', `${height}px`)
      lastHeight = height
    }
    if (top !== lastTop) {
      root.style.setProperty('--app-top', `${top}px`)
      lastTop = top
    }
    const keyboardOpen = window.innerHeight - height > KEYBOARD_MIN_PX
    if (keyboardOpen) root.dataset.keyboard = 'open'
    else delete root.dataset.keyboard
  }

  function schedule() {
    if (frame === 0) frame = window.requestAnimationFrame(apply)
  }

  apply()
  viewport?.addEventListener('resize', schedule)
  viewport?.addEventListener('scroll', schedule)
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', () => {
    // iOS reports the old size for a moment after rotating.
    schedule()
    window.setTimeout(schedule, 300)
  })

  // The document itself must never scroll. iOS still nudges it when a field
  // near the bottom gains focus; put it back so nothing ends up off-screen.
  window.addEventListener('scroll', () => {
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0)
  })
}
