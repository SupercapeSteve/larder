/**
 * Moves open tabs and installed PWAs onto a new deploy without losing anything.
 *
 * Detection: an installed iOS PWA can stay alive for days without a navigation,
 * so a check on cold load alone is not enough. We compare the compiled
 * `__APP_BUILD_ID__` against an uncached `/version.json` whenever the user
 * arrives (boot, tab focus, return from background, reconnect) — the moments
 * they are least likely to be mid-task — and also accept the service worker's
 * own `controllerchange` signal.
 *
 * Applying: a reload is only safe when nothing would be lost. It waits while
 * any text field on the page holds typed text, while a sheet or dialog is open,
 * or while a write is still in flight. A visible reload only happens just after
 * the user arrives; otherwise it applies when the page is hidden.
 */

const RELOAD_GUARD_KEY = 'larder.reloadedBuildId'
const CHUNK_GUARD_KEY = 'larder.chunkReloadAt'
/** Give a new service worker this long to take control before reloading anyway. */
const SW_HANDOFF_MS = 8_000
/** A visible reload is only acceptable this soon after the user arrives. */
const ARRIVAL_WINDOW_MS = 20_000

let updateReady = false
let reloading = false
let arrivedAt = Date.now()
let busyCheck: () => boolean = () => false

/** Lets the React side report in-flight writes without this module importing it. */
export function registerBusyCheck(check: () => boolean): void {
  busyCheck = check
}

function hasTypedText(): boolean {
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]):not([type=hidden]), textarea',
  )
  for (const field of fields) {
    if (field.value.trim().length > 0) return true
  }
  return false
}

function safeToReload(): boolean {
  return !hasTypedText() && !document.body.classList.contains('modal-open') && !busyCheck()
}

function reloadNow(): void {
  if (reloading) return
  reloading = true
  window.location.reload()
}

function applyIfSafe(): void {
  if (!updateReady || reloading) return
  // Hidden or not, never lose typed text, an open sheet or an in-flight write.
  if (!safeToReload()) return
  // Visible: only right after arriving, before they are into a task. Later
  // than that it waits for the page to be hidden.
  if (document.visibilityState === 'hidden' || Date.now() - arrivedAt < ARRIVAL_WINDOW_MS) reloadNow()
}

function markUpdateReady(): void {
  updateReady = true
  applyIfSafe()
}

function session(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function setSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    /* private mode: the guard is best-effort */
  }
}

export function startAppUpdater(): void {
  // A lazy chunk 404s when a tab opened before a deploy navigates after it —
  // the app is already broken at that point, so reload straight away, but only
  // once a minute so a chunk that is genuinely missing cannot loop forever.
  window.addEventListener('vite:preloadError', (event) => {
    const last = Number(session(CHUNK_GUARD_KEY) ?? 0)
    if (Date.now() - last < 60_000) return
    setSession(CHUNK_GUARD_KEY, String(Date.now()))
    event.preventDefault()
    reloadNow()
  })

  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return

  const hadController = Boolean(navigator.serviceWorker.controller)
  let registration: ServiceWorkerRegistration | null = null

  // sw.ts calls skipWaiting() + clients.claim(), so a new worker takes over on
  // its own. On a first install there is nothing stale to replace.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) markUpdateReady()
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        registration = reg
      })
      .catch((error: unknown) => console.warn('[larder] service worker registration failed', error))
  })

  let checking = false
  async function check(): Promise<void> {
    if (checking || updateReady || navigator.onLine === false) return
    checking = true
    try {
      const response = await fetch('/version.json', { cache: 'no-store' })
      if (!response.ok) return
      const data = (await response.json()) as { buildId?: unknown }
      const remote = typeof data.buildId === 'string' ? data.buildId : null
      if (!remote || remote === __APP_BUILD_ID__) return
      // Already reloaded once for this build and still behind: the host or a
      // cache is serving the old bundle. Don't loop.
      if (session(RELOAD_GUARD_KEY) === remote) return
      setSession(RELOAD_GUARD_KEY, remote)

      // Fetch the new worker; its activation fires controllerchange, which
      // marks the update ready with the new precache already in place.
      await registration?.update().catch(() => undefined)
      window.setTimeout(markUpdateReady, registration ? SW_HANDOFF_MS : 0)
    } catch {
      /* offline or a captive portal: the next arrival checks again */
    } finally {
      checking = false
    }
  }

  /** The user has just opened or come back to the app. */
  function arrive(): void {
    arrivedAt = Date.now()
    void check()
  }

  window.setTimeout(arrive, 2_500)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') arrive()
    applyIfSafe()
  })
  window.addEventListener('focus', arrive)
  // Reconnecting is not arriving: signal comes and goes mid-shop, so this
  // only checks and leaves applying to the next arrival or hide.
  window.addEventListener('online', () => void check())
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) arrive()
  })
  // Blocked earlier by a typed field or an open sheet: apply as soon as the
  // user finishes with it.
  document.addEventListener('focusout', () => window.setTimeout(applyIfSafe, 100))
  document.addEventListener('submit', () => window.setTimeout(applyIfSafe, 300))
}
