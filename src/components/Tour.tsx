import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Compass, X } from 'lucide-react'
import { ItemRow } from '@/components/ItemRow'
import { useScrollLock } from '@/hooks/useScrollLock'
import { readLocal, writeLocal } from '@/lib/storage'
import { CURRENT_VERSION, LAST_SEEN_VERSION_KEY } from '@/lib/changelog'
import type { Item } from '@/types/database'

/* ── When to offer it ─────────────────────────────────────────────────────── *
 * Once per account per device. Brand-new accounts get a welcome question;
 * everyone else a one-time "find your way around" offer. Either way it waits
 * for the What's New card to be dismissed and for no sheet to be open, so two
 * pop-ups never stack. Settings can start it again whenever.
 * ─────────────────────────────────────────────────────────────────────────── */

const offeredKey = (userId: string) => `tour.offered.${userId}`
export const WHATS_NEW_CLOSED_EVENT = 'larder:whats-new-closed'

export function markTourOffered(userId: string): void {
  writeLocal(offeredKey(userId), '1')
}

/** Should the offer appear now? Re-checked when What's New closes. */
export function useTourOffer(userId: string | null, ready: boolean): boolean {
  const [due, setDue] = useState(false)
  useEffect(() => {
    if (!userId || !ready) return
    if (readLocal(offeredKey(userId)) !== null) return
    let timer = 0
    const check = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (readLocal(offeredKey(userId)) !== null) return
        if (readLocal(LAST_SEEN_VERSION_KEY) !== CURRENT_VERSION) return
        if (document.body.classList.contains('modal-open')) {
          check()
          return
        }
        setDue(true)
      }, 1200)
    }
    check()
    window.addEventListener(WHATS_NEW_CLOSED_EVENT, check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(WHATS_NEW_CLOSED_EVENT, check)
    }
  }, [userId, ready])
  return due
}

export function TourOffer({
  open,
  isNewAccount,
  onStart,
  onDecline,
}: {
  open: boolean
  isNewAccount: boolean
  onStart: () => void
  onDecline: () => void
}) {
  useScrollLock(open)
  const startRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    startRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDecline()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onDecline])
  if (!open) return null
  return createPortal(
    <div className="sheet-frame safe-x fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center">
      <button type="button" aria-label="Not now" className="animate-backdrop-in absolute inset-0 bg-black/45" onClick={onDecline} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-offer-title"
        aria-describedby="tour-offer-body"
        className="safe-bottom animate-sheet-in relative w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-larder-900"
      >
        <div className="hero flex flex-col items-center gap-2 px-5 pb-5 pt-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-white ring-1 ring-white/30" aria-hidden>
            <Compass className="h-7 w-7" />
          </span>
          <h2 id="tour-offer-title" className="text-xl font-bold tracking-tight text-white">
            {isNewAccount ? 'Welcome to Larder' : 'Find your way around'}
          </h2>
        </div>
        <div className="px-5 pb-5 pt-4">
          <p id="tour-offer-body" className="text-center text-sm text-larder-700 dark:text-larder-300">
            {isNewAccount
              ? 'Want a quick tour? One minute on adding things, ticking them off, lists, households and settings.'
              : 'Larder does a lot more now. Take a one-minute tour of where everything lives?'}
          </p>
          <p className="mt-1.5 text-center text-xs text-larder-500">You can take it again any time from Settings.</p>
          <div className="mt-4 flex flex-col gap-2">
            <button ref={startRef} type="button" className="btn-primary w-full" onClick={onStart}>
              Show me around
            </button>
            <button type="button" className="btn-ghost w-full" onClick={onDecline}>
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── The tour ─────────────────────────────────────────────────────────────── */

type Step = {
  id: string
  /** `data-tour` value of the element to spotlight; none = a centred card. */
  target?: string
  title: string
  body: string
  extra?: 'practice'
}

const STEPS: readonly Step[] = [
  {
    id: 'welcome',
    title: 'Here’s how Larder works',
    body: 'A quick look at the main things. Use Next to move on, or close the tour whenever you like.',
  },
  {
    id: 'add',
    target: 'add',
    title: 'Add anything',
    body: 'Type milk, “2 loaves of bread” or a phone charger. Larder puts each one in the right aisle. Add a few at once with commas.',
  },
  {
    id: 'practice',
    title: 'Try it on these',
    body: 'These are just for practice, not your real list.',
    extra: 'practice',
  },
  {
    id: 'pills',
    target: 'pills',
    title: 'Lists',
    body: 'Everything is the whole shop in one place. Tap a list (Christmas, back to school, taco night…) to see only its items, or + to start a new one.',
  },
  {
    id: 'tiles',
    target: 'tiles',
    title: 'All your lists',
    body: 'Every list as a tile, with how much is done. Handy when you have a few on the go.',
  },
  {
    id: 'find',
    target: 'find',
    title: 'Find things fast',
    body: 'Search the list, or narrow it to groceries, other shopping, a store or a person.',
  },
  {
    id: 'household',
    target: 'household',
    title: 'Switch household',
    body: 'Tap the name to jump between households, or start or join another one.',
  },
  {
    id: 'household-settings',
    target: 'household-settings',
    title: 'Household settings',
    body: 'The invite code, who’s in and what they can do, currency, aisles and Siri.',
  },
  {
    id: 'account',
    target: 'account',
    title: 'Your settings',
    body: 'Your name and photo, colours and text size, notifications, and this tour if you want it again.',
  },
  {
    id: 'done',
    title: 'You’re all set',
    body: 'One last tip: if something lands in the wrong aisle, move it once and Larder remembers for next time.',
  },
]

type Rect = { top: number; left: number; width: number; height: number }

function findTarget(id: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)
  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * A spotlight tour over the real screen. Steps whose element isn't on screen
 * (a viewer has no add bar; search appears once a list has a few items) are
 * skipped, so it never points at nothing. The page underneath can't be tapped
 * while it runs, so nothing real changes by accident.
 */
export function Tour({ open, onClose }: { open: boolean; onClose: () => void }) {
  useScrollLock(open)
  // Which steps have something to point at, decided after the screen has
  // rendered (opened from Settings, the tour mounts with the list itself).
  const [steps, setSteps] = useState<readonly Step[]>([])
  const [index, setIndex] = useState(0)
  useLayoutEffect(() => {
    if (!open) {
      setSteps([])
      return
    }
    const pick = () => STEPS.filter((s) => !s.target || findTarget(s.target))
    setSteps(pick())
    // One more look a frame later, for anything that mounts a beat behind.
    const frame = requestAnimationFrame(() => {
      setSteps((current) => {
        const next = pick()
        return next.length > current.length ? next : current
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])
  const [rect, setRect] = useState<Rect | null>(null)
  const [viewport, setViewport] = useState({ w: 0, h: 0 })
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [bubbleHeight, setBubbleHeight] = useState(0)

  useEffect(() => {
    if (open) setIndex(0)
  }, [open])

  const step = steps[index] as Step | undefined
  const last = index === steps.length - 1

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight })
    const el = step?.target ? findTarget(step.target) : null
    if (!el) {
      setRect(null)
      return
    }
    const r = el.getBoundingClientRect()
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
  }, [step])

  // Bring the target into view, then follow it through resizes and scrolls.
  useLayoutEffect(() => {
    if (!open || !step) return
    const el = step.target ? findTarget(step.target) : null
    // Instant, so the spotlight is measured where the element really ends up.
    // Inside the page it is centred, clear of the sticky header and footer.
    el?.scrollIntoView({ block: el.closest('main') ? 'center' : 'nearest', inline: 'nearest', behavior: 'auto' })
    measure()
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    // Fonts, images and sheet motion can still nudge things for a moment.
    const settle = window.setTimeout(schedule, 250)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    window.visualViewport?.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      window.visualViewport?.removeEventListener('resize', schedule)
    }
  }, [open, step, measure])

  useLayoutEffect(() => {
    if (bubbleRef.current) setBubbleHeight(bubbleRef.current.offsetHeight)
  })

  // Focus the card on each step so screen readers announce it.
  useEffect(() => {
    if (open) bubbleRef.current?.focus({ preventScroll: true })
  }, [open, index])

  const next = useCallback(() => {
    if (last) onClose()
    else setIndex((i) => Math.min(i + 1, steps.length - 1))
  }, [last, onClose, steps.length])
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, next, back, onClose])

  if (!open || !step) return null

  // ── Geometry ──
  const pad = 6
  const margin = 12
  const vw = viewport.w || window.innerWidth
  const vh = viewport.h || window.innerHeight
  const spot = rect
    ? {
        top: Math.max(rect.top - pad, 4),
        left: Math.max(rect.left - pad, 4),
        width: Math.min(rect.width + pad * 2, vw - 8),
        height: rect.height + pad * 2,
      }
    : { top: vh / 2, left: vw / 2, width: 0, height: 0 }
  const bubbleWidth = Math.min(360, vw - margin * 2)
  let bubbleTop: number
  let bubbleLeft = (vw - bubbleWidth) / 2
  if (rect) {
    const below = spot.top + spot.height + margin
    const above = spot.top - margin - bubbleHeight
    const roomBelow = vh - below - margin
    if (roomBelow >= bubbleHeight || roomBelow >= spot.top) {
      bubbleTop = Math.min(below, vh - bubbleHeight - margin)
    } else {
      bubbleTop = Math.max(above, margin)
    }
    const centre = spot.left + spot.width / 2
    bubbleLeft = Math.min(Math.max(centre - bubbleWidth / 2, margin), vw - bubbleWidth - margin)
  } else {
    bubbleTop = Math.max((vh - bubbleHeight) / 2, margin)
  }
  const motion = reducedMotion() ? 'none' : undefined

  return createPortal(
    <div className="fixed inset-0 z-[70]" data-tour-layer>
      {/* Swallows taps on the page; the spotlight is only a picture. */}
      <div className="absolute inset-0" aria-hidden onPointerDown={(e) => e.preventDefault()} />
      <div
        aria-hidden
        className="tour-spot pointer-events-none absolute"
        data-centred={rect ? undefined : ''}
        style={{ ...spot, transition: motion }}
      />
      <div
        ref={bubbleRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
        className="tour-bubble absolute rounded-2xl bg-white p-4 shadow-2xl outline-none ring-1 ring-black/5 dark:bg-larder-800 dark:ring-white/10"
        style={{ top: bubbleTop, left: bubbleLeft, width: bubbleWidth, transition: motion, maxHeight: vh - margin * 2 }}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-larder-500">
            {index + 1} of {steps.length}
          </p>
          <button type="button" onClick={onClose} className="tap -mr-3 -mt-3 shrink-0 rounded-xl text-larder-500" aria-label="Close the tour">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div key={step.id} className="tour-step">
          <h2 id="tour-title" className="-mt-2 text-base font-semibold text-larder-950 dark:text-larder-50">
            {step.title}
          </h2>
          <p id="tour-body" className="mt-1 text-sm text-larder-700 dark:text-larder-300">
            {step.body}
          </p>
          {step.extra === 'practice' ? <Practice /> : null}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Dots count={steps.length} index={index} />
          <span className="flex-1" />
          {index > 0 ? (
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={back}>
              Back
            </button>
          ) : null}
          <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={next}>
            {last ? 'Done' : index === 0 ? 'Start' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Dots({ count, index }: { count: number; index: number }) {
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 rounded-full transition-all ${
            i === index ? 'w-4 bg-larder-600 dark:bg-larder-400' : 'w-1.5 bg-larder-200 dark:bg-larder-700'
          }`}
        />
      ))}
    </span>
  )
}

/* ── Practice rows ────────────────────────────────────────────────────────── *
 * The real ItemRow on pretend items, so the gestures people learn here are
 * exactly the ones on their list. Nothing here touches the server.
 * ─────────────────────────────────────────────────────────────────────────── */

const PRACTICE_BASE: Omit<Item, 'id' | 'name' | 'category' | 'quantity'> = {
  list_id: 'tour',
  note: null,
  price: null,
  for_whom: null,
  store: null,
  link: null,
  photo_path: null,
  private_to: null,
  checked: false,
  added_by: null,
  checked_by: null,
  checked_at: null,
  source: 'app',
  sort_order: 0,
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
}

function practiceItems(): Item[] {
  return [
    { ...PRACTICE_BASE, id: 'tour-1', name: 'Bananas', category: 'Produce', quantity: '6' },
    { ...PRACTICE_BASE, id: 'tour-2', name: 'Sourdough', category: 'Bakery', quantity: null },
    { ...PRACTICE_BASE, id: 'tour-3', name: 'Phone charger', category: 'Electronics', quantity: null },
  ] as Item[]
}

type Goal = 'tick' | 'delete' | 'details'

const GOALS: ReadonlyArray<{ id: Goal; label: string }> = [
  { id: 'tick', label: 'Tap a row, or swipe it right, to tick it off' },
  { id: 'delete', label: 'Swipe one left to delete it' },
  { id: 'details', label: 'Tap ⋯ for quantity, price, photo and notes' },
]

function Practice() {
  const [items, setItems] = useState<Item[]>(practiceItems)
  const [done, setDone] = useState<ReadonlySet<Goal>>(new Set())
  const [said, setSaid] = useState<string | null>(null)
  const reach = (goal: Goal, message: string) => {
    setDone((d) => new Set(d).add(goal))
    setSaid(message)
  }

  return (
    <div className="mt-3">
      <ul className="space-y-1.5">
        {GOALS.map((g) => (
          <li key={g.id} className="flex items-center gap-2 text-xs text-larder-700 dark:text-larder-300">
            <span
              aria-hidden
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                done.has(g.id)
                  ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-400 dark:text-larder-950'
                  : 'border-larder-300 dark:border-larder-600'
              }`}
            >
              {done.has(g.id) ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : null}
            </span>
            <span className={done.has(g.id) ? 'line-through decoration-larder-400' : undefined}>{g.label}</span>
            <span className="sr-only">{done.has(g.id) ? '(done)' : ''}</span>
          </li>
        ))}
      </ul>
      <div className="tour-practice mt-3 overflow-hidden rounded-xl border border-larder-100 dark:border-larder-800">
        {items.length === 0 ? (
          <PracticeEmpty onReset={() => setItems(practiceItems())} />
        ) : (
          items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              currency="USD"
              memberFor={() => null}
              canCheck
              canEdit
              onToggle={(it) => {
                setItems((all) => all.map((i) => (i.id === it.id ? { ...i, checked: !i.checked } : i)))
                if (!it.checked) reach('tick', `Ticked off ${it.name}. Tap again to untick.`)
              }}
              onEdit={(it) => reach('details', `That opens ${it.name}’s details: quantity, aisle, price, who it’s for, store, link and a photo.`)}
              onDelete={(it) => {
                setItems((all) => all.filter((i) => i.id !== it.id))
                reach('delete', `Deleted ${it.name}. On your real list, Undo brings it back.`)
              }}
            />
          ))
        )}
      </div>
      <p className="mt-2 min-h-[1.25rem] text-xs text-larder-600 dark:text-larder-400" aria-live="polite">
        {said ?? ''}
      </p>
    </div>
  )
}

function PracticeEmpty({ onReset }: { onReset: () => void }): ReactNode {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-3 text-xs text-larder-600 dark:text-larder-400">
      <span>All gone.</span>
      <button type="button" className="font-medium text-larder-700 underline-offset-2 hover:underline dark:text-larder-300" onClick={onReset}>
        Put them back
      </button>
    </div>
  )
}
