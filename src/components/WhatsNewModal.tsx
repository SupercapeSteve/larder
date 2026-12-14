import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, Sparkles, X } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useScrollLock } from '@/hooks/useScrollLock'
import { SheetGrabber, useSheet } from '@/components/sheet'
import { changesSince, CURRENT_VERSION, LAST_SEEN_VERSION_KEY, type SinceChange } from '@/lib/changelog'
import { readLocal, writeLocal } from '@/lib/storage'
import { WHATS_NEW_CLOSED_EVENT } from '@/components/Tour'

const AUTH_PATHS = new Set([
  '/signin',
  '/signup',
  '/forgot-password',
  '/update-password',
  '/confirm',
  '/patch-notes',
])

/** Beyond this the card lists the count and points at the full notes. */
const MAX_SHOWN = 8

/**
 * Lightweight "What's new" card shown once after Larder updates. It covers
 * every release since this device last saw one, merged and ordered by how
 * much each change matters, so someone who skipped a few updates sees the
 * big things first. Clicking anywhere outside on the backdrop, pressing Escape, or
 * tapping Got it / × dismisses it immediately so it never gets in the way of
 * shopping.
 */
export function WhatsNewModal() {
  const { status } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [since, setSince] = useState<{ from: string; count: number; changes: SinceChange[] } | null>(null)

  useEffect(() => {
    if (status !== 'signed-in') {
      setOpen(false)
      return
    }
    if (AUTH_PATHS.has(location.pathname)) return

    const seen = readLocal(LAST_SEEN_VERSION_KEY)
    if (seen === CURRENT_VERSION) return
    // Nothing recorded means a first visit on this device: someone who has
    // just signed up has no use for a list of changes. Start counting from here.
    if (seen === null) {
      writeLocal(LAST_SEEN_VERSION_KEY, CURRENT_VERSION)
      return
    }

    const { releases, changes } = changesSince(seen)
    if (changes.length === 0) {
      writeLocal(LAST_SEEN_VERSION_KEY, CURRENT_VERSION)
      return
    }
    setSince({ from: seen, count: releases.length, changes })
    const timer = setTimeout(() => setOpen(true), 450)
    return () => clearTimeout(timer)
  }, [status, location.pathname])

  function dismiss() {
    writeLocal(LAST_SEEN_VERSION_KEY, CURRENT_VERSION)
    setOpen(false)
    // The tour offer waits for this card so the two never stack.
    window.dispatchEvent(new Event(WHATS_NEW_CLOSED_EVENT))
  }

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') dismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  useScrollLock(open)

  const sheet = useSheet(open, dismiss)

  if (!sheet.mounted || !since) return null
  const shown = since.changes.slice(0, MAX_SHOWN)
  const more = since.changes.length - shown.length

  return (
    <div className="sheet-frame safe-x fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      {/* Clicking anywhere outside the card dismisses immediately. */}
      <button
        type="button"
        aria-label="Dismiss what's new"
        className={`animate-backdrop-in absolute inset-0 cursor-default bg-black/40 ${sheet.backdropClass}`}
        onClick={sheet.close}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        className={`safe-bottom animate-sheet-in scroll-y relative max-h-[calc(var(--app-height,100dvh)-1rem)] w-full max-w-md rounded-t-3xl bg-white p-4 shadow-2xl min-[380px]:p-5 sm:m-3 sm:max-h-[calc(var(--app-height,100dvh)-2rem)] sm:rounded-2xl dark:bg-larder-900 ${sheet.panelClass}`}
      style={sheet.panelStyle}
      >
        <SheetGrabber {...sheet.grabber} />

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-300">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2
                  id="whats-new-title"
                  className="text-base font-semibold text-larder-950 dark:text-larder-50"
                >
                  What’s new in Larder
                </h2>
                <span className="rounded-full bg-larder-100 px-2 py-0.5 text-[11px] font-semibold text-larder-700 dark:bg-larder-800 dark:text-larder-300">
                  v{CURRENT_VERSION}
                </span>
              </div>
              <p className="text-xs text-larder-600 dark:text-larder-400">
                {since.count === 1
                  ? `Since v${since.from}`
                  : `${since.count} updates since you last opened it (v${since.from})`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={sheet.close}
            className="tap -mr-2 -mt-1 shrink-0 rounded-xl text-larder-500 hover:text-larder-800 dark:hover:text-larder-200"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <ul className="mt-4 space-y-2.5 text-sm text-larder-800 dark:text-larder-200">
          {shown.map((change) => (
            <li key={change.text} className="flex items-start gap-2.5">
              {change.importance === 3 ? (
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
              ) : (
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-larder-600 dark:text-larder-400"
                  strokeWidth={2.5}
                  aria-hidden
                />
              )}
              <span className={`leading-snug ${change.importance === 3 ? 'font-medium text-larder-950 dark:text-larder-50' : ''}`}>
                {change.text}
              </span>
            </li>
          ))}
          {more > 0 ? (
            <li className="pl-6 text-xs text-larder-500">
              Plus {more} smaller {more === 1 ? 'change' : 'changes'} in the patch notes.
            </li>
          ) : null}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              sheet.close()
              navigate('/patch-notes')
            }}
            className="btn-ghost px-3 text-xs font-medium"
          >
            All patch notes
          </button>
          <button type="button" onClick={sheet.close} className="btn-primary min-w-[7rem] flex-1 sm:flex-none">
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
