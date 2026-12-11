import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, ExternalLink, Gift, Lock, MoreHorizontal, RotateCcw, Store, Trash2 } from 'lucide-react'
import { formatMoney, linkHost } from '@/lib/money'
import { PhotoThumb } from '@/components/ItemPhoto'
import { useHaptic, usePreferences } from '@/hooks/usePreferences'
import { Avatar } from '@/components/Avatar'
import { DEFAULT_SUBLIST_EMOJI } from '@/lib/sublists'
import type { Item, Sublist } from '@/types/database'

const SWIPE_TRIGGER_PX = 96
const SWIPE_SOFT_MAX_PX = 132
const MOVE_TOLERANCE_PX = 8
const LONG_PRESS_MS = 480
/** iOS owns the left screen edge for its back gesture — don't fight it. */
const EDGE_GUARD_PX = 24
/** A finger has to travel this far before we decide it's a swipe or a scroll. */
const TICK_BEAT_MS = 420
const UNTICK_BEAT_MS = 220
const AXIS_LOCK_PX = 10
/** Highlight a press only once it's clearly not the start of a scroll. */
const PRESS_HIGHLIGHT_DELAY_MS = 90

export type RowMember = {
  displayName: string
  avatarEmoji: string | null
  avatarColor: string | null
  avatarUrl: string | null
}

type ItemRowProps = {
  item: Item
  /** Sub-lists this item belongs to, excluding any active sub-list filter. */
  sublists?: readonly Sublist[]
  /** Resolves a user id to who they are — used for "who added / who checked". */
  memberFor: (userId: string | null) => RowMember | null
  canCheck?: boolean
  canEdit?: boolean
  onToggle: (item: Item) => void
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void
  onSelectSublist?: (sublistId: string) => void
  /** Household currency (ISO code) for the price. */
  currency?: string
}

/** Rubber-band resistance past the trigger point, so the row never runs away. */
function damped(dx: number): number {
  const distance = Math.abs(dx)
  if (distance <= SWIPE_TRIGGER_PX) return dx
  const overshoot = distance - SWIPE_TRIGGER_PX
  const resisted = SWIPE_TRIGGER_PX + overshoot * 0.35
  return Math.sign(dx) * Math.min(resisted, SWIPE_SOFT_MAX_PX)
}

export function ItemRow({
  item,
  sublists = [],
  memberFor,
  canCheck = true,
  canEdit = true,
  onToggle,
  onEdit,
  onDelete,
  onSelectSublist,
  currency,
}: ItemRowProps) {
  const { preferences } = usePreferences()
  const haptic = useHaptic()

  // The drag never goes through React state: re-rendering the row on every
  // pointer move is what made swiping stutter. paint() writes the transform
  // straight onto the elements, once per frame.
  const offset = useRef(0)
  const swiping = useRef(false)
  const frame = useRef(0)
  const rowRef = useRef<HTMLDivElement>(null)
  const tickRef = useRef<HTMLDivElement>(null)
  const deleteRef = useRef<HTMLDivElement>(null)

  function paint() {
    frame.current = 0
    const x = offset.current
    const row = rowRef.current
    if (!row) return
    const progress = Math.min(1, Math.abs(x) / SWIPE_TRIGGER_PX)
    const ease = swiping.current ? 'none' : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)'
    row.style.transition = ease
    row.style.transform = x === 0 ? '' : `translate3d(${x}px, 0, 0)`
    for (const [panel, active, armedColor, color] of [
      [tickRef.current, x > 0, '#16a34a', '#15803d'],
      [deleteRef.current, x < 0, '#dc2626', '#b91c1c'],
    ] as const) {
      if (!panel) continue
      panel.style.transition = swiping.current ? 'none' : 'opacity 200ms ease'
      panel.style.opacity = active ? String(progress) : '0'
      panel.style.backgroundColor = progress >= 1 ? armedColor : color
      const icon = panel.firstElementChild as HTMLElement | null
      if (icon) icon.style.transform = `scale(${0.8 + progress * 0.35})`
    }
  }

  function setOffset(x: number) {
    offset.current = x
    if (frame.current === 0) frame.current = requestAnimationFrame(paint)
  }
  function setSwiping(on: boolean) {
    swiping.current = on
    if (rowRef.current) rowRef.current.style.willChange = on ? 'transform' : ''
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const [pressed, setPressed] = useState(false)
  const [justChecked, setJustChecked] = useState(false)

  const start = useRef<{ x: number; y: number } | null>(null)
  // Decided once per gesture: 'x' is a swipe, 'y' belongs to the list scroll.
  // Re-deciding on every move made rows wobble sideways while scrolling.
  const axis = useRef<'x' | 'y' | null>(null)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const gestureHandled = useRef(false)
  const armed = useRef(false)
  const wasChecked = useRef(item.checked)

  // Ticking plays out in place first (the circle fills, a line strikes
  // through the name) and only then does the row glide to its new section.
  // Moving instantly felt like the row was yanked away from under the finger.
  // A second tap during the beat cancels it.
  const [shownChecked, setShownChecked] = useState<boolean | null>(null)
  const toggleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const checked = shownChecked ?? item.checked

  function toggle() {
    haptic(8)
    if (toggleTimer.current) {
      clearTimeout(toggleTimer.current)
      toggleTimer.current = null
      setShownChecked(null)
      setJustChecked(false)
      return
    }
    const next = !item.checked
    setShownChecked(next)
    if (next) setJustChecked(true)
    toggleTimer.current = setTimeout(() => {
      toggleTimer.current = null
      onToggle(item)
    }, next ? TICK_BEAT_MS : UNTICK_BEAT_MS)
  }

  // Once the real value arrives (or changes elsewhere), stop overriding it.
  useEffect(() => {
    setShownChecked(null)
    if (!item.checked) setJustChecked(false)
    wasChecked.current = item.checked
  }, [item.checked])

  useEffect(() => () => {
    if (toggleTimer.current) clearTimeout(toggleTimer.current)
  }, [])

  function cancelLongPress() {
    if (longPressTimer.current !== null) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    if (pressTimer.current !== null) {
      clearTimeout(pressTimer.current)
      pressTimer.current = null
    }
  }

  // A row can unmount mid-press (ticked into another section, deleted live).
  useEffect(() => () => cancelLongPress(), [])

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    if (!canCheck && !canEdit) return

    // Presses that land on a real control belong to that control. Without this
    // the row's own tap handler fires *as well as* the button's onClick — the
    // checkbox toggles twice and nets out to nothing, and the edit button
    // toggles the item on its way to opening the sheet. Bailing out before
    // setPointerCapture also matters: capturing here can swallow the click.
    if (event.target instanceof Element && event.target.closest('button') !== null) {
      start.current = null
      return
    }

    start.current = { x: event.clientX, y: event.clientY }
    axis.current = null
    gestureHandled.current = false
    armed.current = false
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null
      setPressed(true)
    }, PRESS_HIGHLIGHT_DELAY_MS)

    if (canEdit) {
      longPressTimer.current = setTimeout(() => {
        gestureHandled.current = true
        longPressTimer.current = null
        setPressed(false)
        haptic(12)
        onEdit(item)
      }, LONG_PRESS_MS)
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!start.current) return
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y

    if (Math.abs(dx) > MOVE_TOLERANCE_PX || Math.abs(dy) > MOVE_TOLERANCE_PX) {
      cancelLongPress()
      setPressed(false)
    }

    if (axis.current === null) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return
      // Clearly sideways, not from the screen edge (that's the system back
      // gesture): a swipe. Left deletes, right ticks. Anything else scrolls.
      const sideways = Math.abs(dx) > Math.abs(dy) * 1.3
      const allowed = dx < 0 ? canEdit : canCheck
      axis.current = allowed && sideways && start.current.x >= EDGE_GUARD_PX ? 'x' : 'y'
      if (axis.current === 'x') event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (axis.current !== 'x') return

    // Start from where the lock happened so the row doesn't jump.
    let travel = dx < 0 ? Math.min(0, dx + AXIS_LOCK_PX) : Math.max(0, dx - AXIS_LOCK_PX)
    if ((travel < 0 && !canEdit) || (travel > 0 && !canCheck)) travel = 0
    setSwiping(true)
    const next = damped(travel)
    // One tick the moment the row is far enough to delete, so you know before
    // you let go rather than after.
    if (!armed.current && Math.abs(next) >= SWIPE_TRIGGER_PX) {
      armed.current = true
      haptic(10)
    } else if (armed.current && Math.abs(next) < SWIPE_TRIGGER_PX) {
      armed.current = false
    }
    setOffset(next)
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    cancelLongPress()
    setPressed(false)
    const origin = start.current
    start.current = null
    // The press started on a button; that button's click handler owns it.
    if (!origin) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    const wasSwiping = swiping.current || axis.current === 'x'
    const scrolled = axis.current === 'y'
    axis.current = null
    setSwiping(false)

    const released = offset.current
    if (canEdit && released <= -SWIPE_TRIGGER_PX) {
      // Let it finish sliding out rather than vanishing mid-gesture.
      setOffset(-SWIPE_SOFT_MAX_PX)
      onDelete(item)
      return
    }
    setOffset(0)
    if (canCheck && released >= SWIPE_TRIGGER_PX) {
      // Swiped right: the row springs back and ticks (or unticks) in place.
      gestureHandled.current = true
      toggle()
      return
    }

    if (gestureHandled.current || wasSwiping || scrolled || !canCheck) return

    const dx = Math.abs(event.clientX - origin.x)
    const dy = Math.abs(event.clientY - origin.y)
    if (dx <= MOVE_TOLERANCE_PX && dy <= MOVE_TOLERANCE_PX) toggle()
  }

  function onPointerCancel() {
    cancelLongPress()
    start.current = null
    axis.current = null
    setPressed(false)
    setSwiping(false)
    setOffset(0)
  }

  const addedBy = memberFor(item.added_by)
  const checkedBy = memberFor(item.checked_by)
  // Who to show: whoever last acted on it.
  const actor = item.checked && checkedBy ? checkedBy : addedBy
  const actorId = item.checked && checkedBy ? item.checked_by : item.added_by
  const attribution = !preferences.showAttribution
    ? null
    : item.checked && checkedBy
      ? `Checked by ${checkedBy.displayName}`
      : addedBy
        ? `Added by ${addedBy.displayName}`
        : null


  const hasMeta = Boolean(item.note || attribution || item.source === 'siri' || sublists.length > 0)

  return (
    <li className="relative overflow-hidden">
      {/* Revealed behind the row as it slides away. */}
      {canCheck ? (
        <div
          ref={tickRef}
          aria-hidden
          className="absolute inset-y-0 left-0 flex items-center justify-center"
          style={{ width: SWIPE_SOFT_MAX_PX, opacity: 0, backgroundColor: '#15803d' }}
        >
          <span className="flex">
            {checked ? (
              <RotateCcw className="h-5 w-5 text-white" aria-hidden />
            ) : (
              <Check className="h-5 w-5 text-white" strokeWidth={3} aria-hidden />
            )}
          </span>
        </div>
      ) : null}
      {canEdit ? (
        <div
          ref={deleteRef}
          aria-hidden
          className="absolute inset-y-0 right-0 flex items-center justify-center"
          style={{ width: SWIPE_SOFT_MAX_PX, opacity: 0, backgroundColor: '#b91c1c' }}
        >
          <span className="flex">
            <Trash2 className="h-5 w-5 text-white" aria-hidden />
          </span>
        </div>
      ) : null}

      <div
        ref={rowRef}
        role="group"
        className={`pressable relative flex touch-pan-y items-center gap-2 min-[360px]:gap-3 ${
          pressed ? 'bg-larder-100 dark:bg-larder-800' : 'bg-white dark:bg-larder-900'
        }`}
        style={{
          paddingLeft: 12,
          paddingRight: canEdit ? 8 : 12,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <button
          type="button"
          disabled={!canCheck}
          onClick={(event) => {
            event.stopPropagation()
            if (!canCheck) return
            toggle()
          }}
          aria-pressed={checked}
          aria-label={`${checked ? 'Uncheck' : 'Check off'} ${item.name}`}
          className="tap -ml-1.5 shrink-0 rounded-xl disabled:opacity-60"
        >
          <span
            aria-hidden
            className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 ${
              justChecked ? 'animate-pop' : ''
            } ${
              checked
                ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-400 dark:text-larder-950'
                : 'border-larder-300 dark:border-larder-600'
            }`}
            style={{ transition: 'background-color 160ms ease, border-color 160ms ease' }}
          >
            <Check
              className="h-4 w-4"
              strokeWidth={3}
              style={{
                opacity: checked ? 1 : 0,
                transform: checked ? 'scale(1)' : 'scale(0.6)',
                transition: 'opacity 140ms ease, transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </span>
        </button>

        <span className="flex min-h-[50px] min-w-0 flex-1 flex-col justify-center py-2">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className="min-w-0 max-w-full break-words text-[0.9375rem] leading-snug"
            >
              {/* Inline, so the strike line follows each wrapped line. */}
              <span className="strike" data-on={checked}>
                {item.name}
              </span>
            </span>
            {item.quantity ? (
              <span className="max-w-full truncate rounded-md bg-larder-100 px-1.5 py-0.5 text-xs font-medium text-larder-700 dark:bg-larder-800 dark:text-larder-300">
                {item.quantity}
              </span>
            ) : null}
            {item.price != null ? (
              <span className="shrink-0 text-xs font-semibold tabular-nums text-larder-700 dark:text-larder-300">
                {formatMoney(item.price, currency ?? 'USD')}
              </span>
            ) : null}
          </span>

          {item.private_to || item.for_whom || item.store || item.link ? (
            <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1">
              {item.private_to ? (
                <span className="row-chip" title="Only you can see this">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">Only you</span>
                </span>
              ) : null}
              {item.for_whom ? (
                <span className="row-chip">
                  <Gift className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">For {item.for_whom}</span>
                </span>
              ) : null}
              {item.store ? (
                <span className="row-chip">
                  <Store className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">{item.store}</span>
                </span>
              ) : null}
              {item.link ? (
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => event.stopPropagation()}
                  className="row-chip text-larder-700 underline-offset-2 hover:underline dark:text-larder-200"
                  title={item.link}
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">{linkHost(item.link)}</span>
                </a>
              ) : null}
            </span>
          ) : null}

          {hasMeta ? (
            <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-larder-500 dark:text-larder-400">
              {item.note ? <span className="min-w-0 truncate">{item.note}</span> : null}
              {item.note && attribution ? <span aria-hidden>·</span> : null}
              {attribution ? (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                  <Avatar
                    userId={actorId}
                    displayName={actor?.displayName ?? null}
                    emoji={actor?.avatarEmoji ?? null}
                    color={actor?.avatarColor ?? null}
                    imageUrl={actor?.avatarUrl ?? null}
                    size="xs"
                  />
                  <span className="truncate">{attribution}</span>
                </span>
              ) : null}
              {item.source === 'siri' ? (
                <span className="shrink-0 text-larder-400" title="Added by voice">
                  · via Siri
                </span>
              ) : null}
              {sublists.map((sub, idx) => (
                <span key={sub.id} className="inline-flex min-w-0 max-w-[12rem] items-center gap-1">
                  {idx > 0 || item.note || attribution || item.source === 'siri' ? (
                    <span aria-hidden>·</span>
                  ) : null}
                  {onSelectSublist ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onSelectSublist(sub.id)
                      }}
                      title={`Filter to ${sub.name}`}
                      className="inline-flex min-w-0 items-center gap-1 truncate text-larder-600 underline-offset-2 hover:underline dark:text-larder-300"
                    >
                      <span className="text-larder-400 dark:text-larder-500">for</span>
                      <span aria-hidden>{sub.emoji ?? DEFAULT_SUBLIST_EMOJI}</span>
                      <span className="truncate">{sub.name}</span>
                    </button>
                  ) : (
                    <span className="inline-flex min-w-0 items-center gap-1 truncate">
                      <span>for</span>
                      <span aria-hidden>{sub.emoji ?? DEFAULT_SUBLIST_EMOJI}</span>
                      <span className="truncate">{sub.name}</span>
                    </span>
                  )}
                </span>
              ))}
            </span>
          ) : null}
        </span>

        {item.photo_path ? <PhotoThumb path={item.photo_path} alt={item.name} /> : null}

        {canEdit ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onEdit(item)
            }}
            aria-label={`Edit ${item.name}`}
            className="tap shrink-0 rounded-xl text-larder-400"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden />
          </button>
        ) : null}
      </div>
    </li>
  )
}
