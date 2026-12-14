import { useEffect, useMemo, useState } from 'react'
import { Check, Wand2, X } from 'lucide-react'
import { useScrollLock } from '@/hooks/useScrollLock'
import { SheetGrabber, useSheet } from '@/components/sheet'
import { SettingsSection } from '@/components/settings'
import { Spinner } from '@/components/ui'
import { useToast } from '@/components/Toast'
import { useDefaultList } from '@/hooks/useHouseholds'
import { useItems, useMoveItemCategories, RESORT_OFFLINE_MESSAGE, type CategoryMove } from '@/hooks/useItems'
import {
  useCategoryRules,
  useDeleteCategoryRule,
  useSaveCategoryRule,
  type StoredRule,
} from '@/hooks/useCategoryRules'
import { useOnline } from '@/hooks/useOnline'
import {
  CATEGORY_EMOJI,
  CATEGORY_ORDER,
  planResort,
  ruleDisagreements,
  type ResortMove,
} from '@/lib/categories'
import type { Item } from '@/types/database'

/**
 * Everything the re-sort needs, and whether it is safe to plan from yet.
 *
 * Items restore instantly from the saved cache, and the household's own
 * corrections load separately: planning from either before the server has
 * answered would treat every hand-made correction as a mistake.
 */
function useResortData(householdId: string) {
  const { list } = useDefaultList(householdId)
  const itemsQuery = useItems(list?.id)
  const rulesQuery = useCategoryRules(householdId)
  // Read both from the server once on arrival, whatever the cache holds, and
  // plan only after that has come back.
  const [fresh, setFresh] = useState<'pending' | 'done' | 'failed'>('pending')
  const { refetch: refetchItems } = itemsQuery
  const { refetch: refetchRules } = rulesQuery
  const listId = list?.id
  useEffect(() => {
    if (!listId) return
    let live = true
    setFresh('pending')
    Promise.all([refetchItems({ throwOnError: true }), refetchRules({ throwOnError: true })]).then(
      () => live && setFresh('done'),
      () => live && setFresh('failed'),
    )
    return () => {
      live = false
    }
  }, [listId, refetchItems, refetchRules])
  const ready =
    fresh === 'done' && Boolean(list) && rulesQuery.isSuccess && itemsQuery.isSuccess && !rulesQuery.isFetching
  const failed = fresh === 'failed' || itemsQuery.isError || rulesQuery.isError
  return {
    listId: list?.id ?? '',
    items: itemsQuery.data ?? [],
    rules: rulesQuery.data ?? [],
    ready,
    failed,
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The household settings entry point: a status line and a Review button. */
export function ResortSection({ householdId }: { householdId: string }) {
  const { items, rules, ready, failed, listId } = useResortData(householdId)
  const online = useOnline()
  const [open, setOpen] = useState(false)

  const moves = useMemo(() => (ready ? planResort(items, rules) : []), [ready, items, rules])
  const disagreements = useMemo(() => (ready ? ruleDisagreements(rules) : []), [ready, rules])

  let status: string
  if (failed) status = 'Couldn’t check the list just now.'
  else if (!ready) status = 'Checking every item…'
  else if (moves.length > 0) status = `${plural(moves.length, 'item looks', 'items look')} to be in the wrong aisle.`
  else if (disagreements.length > 0) status = 'Everything matches. Some of your own corrections differ from Larder.'
  else status = `All ${plural(items.length, 'item is', 'items are')} in the right aisle.`

  return (
    <SettingsSection
      title="Re-sort items"
      description="Puts every item back in the aisle it belongs in. Use it after an update, or when things have been filed in the wrong place."
    >
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-larder-800 dark:text-larder-200">
          {!ready && !failed ? <Spinner /> : <Wand2 className="h-4 w-4 shrink-0 text-larder-600 dark:text-larder-400" aria-hidden />}
          <span className="min-w-0" aria-live="polite">{status}</span>
        </span>
        <button
          type="button"
          className={moves.length > 0 ? 'btn-primary shrink-0' : 'btn-secondary shrink-0'}
          disabled={!ready || !online}
          onClick={() => setOpen(true)}
        >
          Review
        </button>
        {!online ? <p className="w-full text-xs text-larder-600 dark:text-larder-400">{RESORT_OFFLINE_MESSAGE}</p> : null}
      </div>
      <ResortSheet
        open={open}
        onClose={() => setOpen(false)}
        householdId={householdId}
        listId={listId}
        items={items}
        rules={rules}
      />
    </SettingsSection>
  )
}

/**
 * The review: every planned move, ticked by default and grouped by the aisle
 * it goes to, plus (unticked by default) the household's own corrections that
 * disagree with Larder, for when the mistake was a person's, not an update's.
 */
export function ResortSheet({
  open,
  onClose,
  householdId,
  listId,
  items,
  rules,
}: {
  open: boolean
  onClose: () => void
  householdId: string
  listId: string
  items: readonly Item[]
  rules: readonly StoredRule[]
}) {
  useScrollLock(open)
  const sheet = useSheet(open, onClose)
  const { showToast } = useToast()
  const moveItems = useMoveItemCategories(listId)
  const deleteRule = useDeleteCategoryRule(householdId)
  const saveRule = useSaveCategoryRule(householdId)
  const online = useOnline()

  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [forget, setForget] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)

  // Fresh choices every time it opens; not on every realtime refresh.
  useEffect(() => {
    if (!open) return
    setSkipped(new Set())
    setForget(new Set())
    setBusy(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') sheet.close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, sheet])

  const disagreements = useMemo(() => ruleDisagreements(rules), [rules])
  const ignoring = useMemo(
    () => new Set(rules.filter((r) => forget.has(r.keyword))),
    [rules, forget],
  )
  const moves = useMemo(() => {
    const planned = planResort(items, rules, ignoring)
    return planned.sort(
      (a, b) => CATEGORY_ORDER[a.to] - CATEGORY_ORDER[b.to] || a.item.name.localeCompare(b.item.name),
    )
  }, [items, rules, ignoring])
  const chosen = moves.filter((m) => !skipped.has(m.item.id))
  const forgetting = disagreements.filter((d) => forget.has(d.rule.keyword))

  if (!sheet.mounted) return null

  const toggle = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  }

  async function apply() {
    if (busy || (chosen.length === 0 && forgetting.length === 0)) return
    setBusy(true)
    const forgotten = forgetting.map((d) => d.rule)
    const plan: CategoryMove[] = chosen.map((m) => ({ item: m.item, to: m.to }))
    try {
      for (const rule of forgotten) await deleteRule.mutateAsync(rule.keyword)
      const moved = await moveItems.mutateAsync(plan)
      sheet.close()
      const parts = [
        plan.length > 0 ? `Moved ${plural(moved, 'item', 'items')}` : null,
        forgotten.length > 0 ? `forgot ${plural(forgotten.length, 'correction', 'corrections')}` : null,
      ].filter(Boolean)
      const skippedByOthers = plan.length - moved
      showToast({
        message:
          `${parts.join(' and ')}.` +
          (skippedByOthers > 0 ? ` ${plural(skippedByOthers, 'item was', 'items were')} changed by someone else first, so left alone.` : ''),
        action: {
          label: 'Undo',
          onAct: () => {
            const back: CategoryMove[] = plan.map(({ item, to }) => ({ item: { ...item, category: to }, to: item.category }))
            moveItems.mutate(back, {
              onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
            })
            for (const rule of forgotten) saveRule.mutate({ keyword: rule.keyword, category: rule.category })
          },
        },
      })
    } catch (error) {
      setBusy(false)
      showToast({ message: (error as Error).message, tone: 'error' })
    }
  }

  // Group the moves by destination so the list reads as "these go to Produce".
  const groups: Array<{ to: ResortMove<Item>['to']; moves: ResortMove<Item>[] }> = []
  for (const move of moves) {
    const last = groups[groups.length - 1]
    if (last && last.to === move.to) last.moves.push(move)
    else groups.push({ to: move.to, moves: [move] })
  }
  const allOn = skipped.size === 0

  let buttonLabel = 'Nothing to change'
  if (chosen.length > 0) buttonLabel = `Move ${plural(chosen.length, 'item', 'items')}`
  else if (forgetting.length > 0) buttonLabel = `Forget ${plural(forgetting.length, 'correction', 'corrections')}`

  return (
    <div className="sheet-frame safe-x fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        className={`animate-backdrop-in absolute inset-0 bg-black/40 ${sheet.backdropClass}`}
        onClick={sheet.close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="resort-title"
        className={`safe-bottom animate-sheet-in relative flex max-h-[calc(var(--app-height,100dvh)-0.75rem)] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:m-3 sm:max-h-[calc(var(--app-height,100dvh)-2rem)] sm:rounded-2xl dark:bg-larder-900 ${sheet.panelClass}`}
        style={sheet.panelStyle}
      >
        <div className="px-4 pt-4 min-[380px]:px-5">
          <SheetGrabber {...sheet.grabber} />
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="resort-title" className="text-lg font-semibold text-larder-950 dark:text-larder-50">
                Re-sort items
              </h2>
              <p className="mt-0.5 text-xs text-larder-600 dark:text-larder-400">
                {moves.length > 0
                  ? 'Untick anything that’s already where you want it.'
                  : 'Everything is in the aisle Larder would choose.'}{' '}
                Corrections your household made by hand are kept.
              </p>
            </div>
            <button type="button" onClick={sheet.close} className="tap -mr-2 shrink-0 rounded-xl text-larder-500" aria-label="Close">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="scroll-y min-h-0 flex-1 px-4 pb-3 min-[380px]:px-5">
          {moves.length > 0 ? (
            <div className="mb-2 flex items-center justify-between text-xs text-larder-600 dark:text-larder-400">
              <span>{plural(moves.length, 'item', 'items')} to move</span>
              <button
                type="button"
                className="tap -my-2 -mr-2 rounded-lg px-2 font-medium text-larder-700 dark:text-larder-300"
                onClick={() => setSkipped(allOn ? new Set(moves.map((m) => m.item.id)) : new Set())}
              >
                {allOn ? 'Untick all' : 'Tick all'}
              </button>
            </div>
          ) : null}

          {groups.map((group) => (
            <section key={group.to} className="mb-3" aria-label={`To ${group.to}`}>
              <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-larder-600 dark:text-larder-400">
                <span aria-hidden>{CATEGORY_EMOJI[group.to]}</span> To {group.to}
              </h3>
              <ul className="overflow-hidden rounded-xl border border-larder-100 dark:border-larder-800">
                {group.moves.map((move) => {
                  const on = !skipped.has(move.item.id)
                  return (
                    <li key={move.item.id} className="border-t border-larder-100 first:border-t-0 dark:border-larder-800">
                      <CheckRow
                        checked={on}
                        onToggle={() => setSkipped((s) => toggle(s, move.item.id))}
                        title={move.item.name}
                        detail={`now in ${CATEGORY_EMOJI[move.from]} ${move.from}`}
                      />
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}

          {disagreements.length > 0 ? (
            <section className="mt-4" aria-labelledby="resort-rules">
              <h3 id="resort-rules" className="text-sm font-semibold text-larder-950 dark:text-larder-50">
                Your household’s corrections
              </h3>
              <p className="mb-2 mt-0.5 text-xs text-larder-600 dark:text-larder-400">
                When someone moves an item, Larder remembers. These disagree with Larder. Tick one to forget it
                and let Larder decide again.
              </p>
              <ul className="overflow-hidden rounded-xl border border-larder-100 dark:border-larder-800">
                {disagreements.map((d) => (
                  <li key={d.rule.keyword} className="border-t border-larder-100 first:border-t-0 dark:border-larder-800">
                    <CheckRow
                      checked={forget.has(d.rule.keyword)}
                      onToggle={() => setForget((s) => toggle(s, d.rule.keyword))}
                      title={`“${d.rule.keyword}”`}
                      detail={`kept in ${CATEGORY_EMOJI[d.ruleSays]} ${d.ruleSays} · Larder says ${CATEGORY_EMOJI[d.larderSays]} ${d.larderSays}`}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="border-t border-larder-100 px-4 pb-4 pt-3 min-[380px]:px-5 dark:border-larder-800">
          {!online ? <p className="mb-2 text-xs text-larder-600 dark:text-larder-400">{RESORT_OFFLINE_MESSAGE}</p> : null}
          <button
            type="button"
            className="btn-primary w-full gap-2"
            disabled={busy || !online || (chosen.length === 0 && forgetting.length === 0)}
            onClick={() => void apply()}
          >
            {busy ? <Spinner /> : null}
            {buttonLabel}
            {chosen.length > 0 && forgetting.length > 0 ? ` · forget ${forgetting.length}` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}

function CheckRow({
  checked,
  onToggle,
  title,
  detail,
}: {
  checked: boolean
  onToggle: () => void
  title: string
  detail: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-tap w-full items-center gap-3 px-3 py-2 text-left active:bg-larder-50 dark:active:bg-larder-800"
    >
      <span
        aria-hidden
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
          checked
            ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-400 dark:text-larder-950'
            : 'border-larder-300 dark:border-larder-600'
        }`}
      >
        {checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-larder-950 dark:text-larder-50">{title}</span>
        <span className="block truncate text-xs text-larder-600 dark:text-larder-400">{detail}</span>
      </span>
    </button>
  )
}
