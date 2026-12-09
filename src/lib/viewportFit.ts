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

/**
 * The whole screen. An installed iOS app has no browser chrome, yet newer
 * iPhones can give it a layout a status bar shorter than the screen, which
 * left an empty strip along the bottom. There, the screen size is the truth.
 * Only a small shortfall is corrected, so iPad split view (a genuinely smaller
 * window) is left alone.
 */
function fullHeight(): number {
  const measured = Math.round(document.documentElement.getBoundingClientRect().height)
  const standaloneIOS = (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (!standaloneIOS) return measured
  const portrait = window.matchMedia('(orientation: portrait)').matches
  const screenHeight = Math.round(portrait ? screen.height : screen.width)
  return screenHeight > measured && screenHeight - measured <= 90 ? screenHeight : measured
}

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
    const visible = Math.round(viewport ? viewport.height : window.innerHeight)
    const keyboardOpen = window.innerHeight - visible > KEYBOARD_MIN_PX
    // With no keyboard, fill the whole screen. Installed iOS apps can report a
    // visual viewport (and innerHeight) a status bar shorter than the screen,
    // which left an empty strip at the bottom; <html> is fixed to the full
    // screen, so its height is the one to trust.
    const height = keyboardOpen ? visible : fullHeight()
    const top = keyboardOpen ? Math.max(0, Math.round(viewport ? viewport.offsetTop : 0)) : 0
    if (height !== lastHeight) {
      root.style.setProperty('--app-height', `${height}px`)
      lastHeight = height
    }
    if (top !== lastTop) {
      root.style.setProperty('--app-top', `${top}px`)
      lastTop = top
    }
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

  // Same for #root: it clips with overflow: hidden, but the browser can still
  // scroll it to reveal a focused field or a #hash target, which shifts the
  // whole app and leaves a gap. Only the screens inside it may scroll.
  const app = document.getElementById('root')
  document.addEventListener(
    'scroll',
    (event) => {
      if (event.target === app && app && (app.scrollTop !== 0 || app.scrollLeft !== 0)) {
        app.scrollTop = 0
        app.scrollLeft = 0
      }
    },
    true,
  )
}
