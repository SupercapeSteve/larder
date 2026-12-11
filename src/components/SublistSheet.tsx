import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Check, ListChecks, Lock, Plus, Search, Trash2, UtensilsCrossed, Users, X } from 'lucide-react'
import { ToggleRow } from '@/components/settings'
import { TextField } from '@/components/ui'
import { useScrollLock } from '@/hooks/useScrollLock'
import { SheetGrabber, useSheet } from '@/components/sheet'
import { CATEGORY_EMOJI, toCategory } from '@/lib/categories'
import {
  DEFAULT_SUBLIST_EMOJI,
  UNIQUE_SUBLIST_EMOJIS,
  suggestSublistEmoji,
} from '@/lib/sublists'
import type { Item, Sublist } from '@/types/database'
import { LIST_TEMPLATES, templateFor, type ListTemplate } from '@/lib/listTemplates'
import { moneyInput, parseMoney } from '@/lib/money'

/** Template icons first (gifts, school, travel…), then the food ones. */
const ICONS: readonly string[] = [
  ...new Set([...LIST_TEMPLATES.map((t) => t.emoji), '🛍️', '🎁', '🏠', '💼', '🧸', '💍', ...UNIQUE_SUBLIST_EMOJIS]),
]

export type SublistFormSubmit = {
  name: string
  emoji: string
  note: string | null
  /** Raw ingredient lines/phrases to create (or match) and attach. */
  rawIngredients: string[]
  /** IDs of existing main-list items that should belong to this sub-list. */
  selectedItemIds: Set<string>
  /** Which template a new list was made from. */
  template: string | null
  budget: number | null
  /** New list only: "Only me". */
  private: boolean
}

type SublistSheetProps = {
  open: boolean
  /** Null when creating a new sub-list; populated when editing an existing one. */
  sublist: Sublist | null
  /** The starting point chosen for a new list (name, icon, suggestions). */
  template?: ListTemplate | null
  /** Household currency (ISO code) for the budget field. */
  currency?: string
  allItems: readonly Item[]
  /** Item IDs currently linked to `sublist` (empty when creating). */
  linkedItemIds: ReadonlySet<string>
  onSave: (payload: SublistFormSubmit) => void
  onDelete?: (sublist: Sublist, alsoDeleteItems: boolean) => void
  /** Share an "Only me" list with the household (one way). */
  onShare?: (sublist: Sublist) => void
  onClose: () => void
}

/**
 * Create or manage a sub-list (dinner recipe, meal plan, party prep).
 *
 * The sub-list itself is only a filter/plan — never an item row on the grocery
 * list. Only the ingredients inside it live on the main list.
 */
export function SublistSheet({
  open,
  sublist,
  template = null,
  currency = 'USD',
  allItems,
  linkedItemIds,
  onSave,
  onDelete,
  onShare,
  onClose,
}: SublistSheetProps) {
  const [onlyMe, setOnlyMe] = useState(false)
  const [confirmShare, setConfirmShare] = useState(false)
  const [name, setName] = useState('')
  const [customEmoji, setCustomEmoji] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [ingredientsText, setIngredientsText] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [itemFilter, setItemFilter] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [confirmDeleteMode, setConfirmDeleteMode] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [budget, setBudget] = useState('')
  const [budgetError, setBudgetError] = useState<string | null>(null)

  const nameRef = useRef<HTMLInputElement>(null)

  useScrollLock(open)

  const sheet = useSheet(open, onClose)

  // Reset only when the sheet opens or switches to another list/template.
  // The parent re-renders constantly (realtime, refetches) and hands in a new
  // Set each time; resetting on that would wipe what the person picked.
  const resetKey = open ? `${sublist?.id ?? "new"}:${template?.id ?? ""}` : null
  useEffect(() => {
    if (!resetKey) return
    if (sublist) {
      setName(sublist.name)
      setCustomEmoji(sublist.emoji ?? DEFAULT_SUBLIST_EMOJI)
      setNote(sublist.note ?? '')
      setSelectedIds(new Set(linkedItemIds))
    } else {
      const named = template && template.id !== 'recipe' && template.id !== 'blank'
      setName(named ? template.name : '')
      setCustomEmoji(template && template.id !== 'recipe' ? template.emoji : null)
      setNote('')
      setSelectedIds(new Set(linkedItemIds))
    }
    setPicked(new Set())
    setBudget(moneyInput(sublist?.budget))
    setBudgetError(null)
    setIngredientsText('')
    setItemFilter('')
    setNameError(null)
    setConfirmDeleteMode(false)
    setOnlyMe(Boolean(sublist?.private_to))
    setConfirmShare(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  // Recipes talk about dishes and ingredients; every other list about items.
  const kind = sublist ? templateFor(sublist.template) : template
  const isRecipe = kind?.id === 'recipe'
  const things = isRecipe ? 'ingredients' : 'items'
  const suggestions = !sublist && template ? template.suggestions : []
  // A shared list can't hold "Only me" items; a private list can hold both.
  const isPrivate = sublist ? Boolean(sublist.private_to) : onlyMe
  const fits = (item: Item) => isPrivate || !item.private_to

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') sheet.close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const activeEmoji = customEmoji ?? suggestSublistEmoji(name)

  const parsedPreview = useMemo(() => {
    if (ingredientsText.trim().length === 0) return []
    const dishTitle = name.trim().toLowerCase()
    return ingredientsText
      .split(/[,;\r\n]+/)
      .map((part) => part.replace(/\s+/g, ' ').trim())
      .filter((part) => part.length > 0 && part.toLowerCase() !== dishTitle)
  }, [ingredientsText, name])

  const filteredExisting = useMemo(() => {
    const q = itemFilter.trim().toLowerCase()
    const base = [...allItems]
      .filter((i) => isPrivate || !i.private_to)
      .sort((a, b) => a.name.localeCompare(b.name))
    if (q.length === 0) return base
    return base.filter((i) => i.name.toLowerCase().includes(q))
  }, [allItems, itemFilter, isPrivate])

  if (!sheet.mounted) return null

  function toggleExisting(itemId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      setNameError(isRecipe ? 'Give the dish a name, like "Nachos" or "Taco Tuesday".' : 'Give the list a name, like "Christmas" or "Office supplies".')
      nameRef.current?.focus()
      return
    }
    const parsedBudget = parseMoney(budget)
    if (parsedBudget === undefined) {
      setBudgetError('Type an amount like 500.')
      return
    }
    onSave({
      budget: parsedBudget,
      name: trimmed.slice(0, 80),
      emoji: activeEmoji,
      note: note.trim().length > 0 ? note.trim().slice(0, 200) : null,
      rawIngredients: [...new Set([...picked, ...parsedPreview])],
      selectedItemIds: new Set(
        [...selectedIds].filter((id) => {
          const item = allItems.find((i) => i.id === id)
          return !item || fits(item)
        }),
      ),
      template: sublist ? sublist.template : (template?.id ?? null),
      private: !sublist && onlyMe,
    })
    sheet.close()
  }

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
        aria-labelledby="sublist-sheet-title"
        className={`safe-bottom animate-sheet-in scroll-y relative max-h-[calc(var(--app-height,100dvh)-0.75rem)] w-full max-w-lg rounded-t-3xl bg-white p-4 shadow-2xl min-[380px]:p-5 sm:m-3 sm:max-h-[calc(var(--app-height,100dvh)-2rem)] sm:rounded-2xl dark:bg-larder-900 ${sheet.panelClass}`}
      style={sheet.panelStyle}
      >
        <SheetGrabber {...sheet.grabber} />

        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="sublist-sheet-title"
              className="flex items-center gap-2 text-lg font-semibold text-larder-950 dark:text-larder-50"
            >
              {isRecipe ? (
                <UtensilsCrossed className="h-5 w-5 shrink-0 text-larder-600 dark:text-larder-400" aria-hidden />
              ) : (
                <ListChecks className="h-5 w-5 shrink-0 text-larder-600 dark:text-larder-400" aria-hidden />
              )}
              <span className="truncate">
                {sublist ? (isRecipe ? 'Edit recipe' : 'Edit list') : isRecipe ? 'New recipe' : kind && kind.id !== 'blank' ? kind.name : 'New list'}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-larder-600 dark:text-larder-400">
              {isRecipe
                ? 'Name the dish, then add its ingredients. They go on your main list too, so one shop covers it.'
                : 'Everything on this list also shows on your main list, so one shop covers it all.'}
            </p>
          </div>
          <button
            type="button"
            onClick={sheet.close}
            className="tap -mr-2 -mt-1 shrink-0 rounded-xl text-larder-500"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              ref={nameRef}
              label={isRecipe ? 'Dish or meal' : 'List name'}
              placeholder={isRecipe ? 'Nachos, Pasta carbonara…' : 'Christmas, Office supplies…'}
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value)
                if (nameError) setNameError(null)
              }}
              error={nameError}
              required
            />

            {!isRecipe ? (
              <TextField
                label={`Budget in ${currency} (optional)`}
                inputMode="decimal"
                autoComplete="off"
                placeholder="500"
                value={budget}
                maxLength={16}
                error={budgetError}
                hint="Larder adds up the prices on this list against it."
                onChange={(e) => {
                  setBudget(e.target.value)
                  if (budgetError) setBudgetError(null)
                }}
              />
            ) : null}

            <TextField
              label="Note (optional)"
              placeholder={isRecipe ? 'Friday dinner · serves 4' : 'By the 20th · for Mia'}
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* ── Who can see it ────────────────────────────────────────────── */}
          {!sublist ? (
            <div className="-mx-1 rounded-2xl border border-larder-200 dark:border-larder-800">
              <ToggleRow
                label="Only me"
                description="Only you will see this list and what you add to it. Good for presents."
                checked={onlyMe}
                onChange={setOnlyMe}
              />
            </div>
          ) : sublist.private_to ? (
            <div className="space-y-2 rounded-2xl border border-larder-200 p-3 dark:border-larder-800">
              <p className="flex items-start gap-2 text-sm text-larder-800 dark:text-larder-200">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>Only you can see this list and what’s on it.</span>
              </p>
              {onShare ? (
                confirmShare ? (
                  <div className="space-y-2">
                    <p className="text-xs text-larder-700 dark:text-larder-300">
                      Everyone in the household will see this list and everything on it. It can’t be made private again.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onShare(sublist)
                          sheet.close()
                        }}
                        className="btn-primary gap-2 text-sm"
                      >
                        <Users className="h-4 w-4" aria-hidden />
                        Share it
                      </button>
                      <button type="button" onClick={() => setConfirmShare(false)} className="btn-secondary text-sm">
                        Keep it private
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmShare(true)} className="btn-secondary gap-2 text-sm">
                    <Users className="h-4 w-4" aria-hidden />
                    Share with household
                  </button>
                )
              ) : null}
            </div>
          ) : null}

          {/* ── Icon picker ───────────────────────────────────────────────── */}
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-xs font-medium text-larder-700 dark:text-larder-300">
              Icon
            </legend>
            <div
              className="scroll-x-pills -mx-1 flex gap-1.5 px-1 py-1.5"
              role="radiogroup"
              aria-label="List icon"
            >
              {ICONS.map((emoji) => {
                const selected = activeEmoji === emoji
                return (
                  <button
                    key={emoji}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Icon ${emoji}`}
                    onClick={() => setCustomEmoji(emoji)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg transition-colors ${
                      selected
                        ? 'bg-larder-600 text-white ring-2 ring-larder-600 ring-offset-1 ring-offset-white dark:bg-larder-500 dark:ring-larder-400 dark:ring-offset-larder-900'
                        : 'bg-larder-100 hover:bg-larder-200 dark:bg-larder-800 dark:hover:bg-larder-700'
                    }`}
                  >
                    <span aria-hidden>{emoji}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* ── Template suggestions: tap to add ───────────────────────────── */}
          {suggestions.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-larder-800 dark:text-larder-200">
                  Suggestions
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPicked((prev) => (prev.size === suggestions.length ? new Set() : new Set(suggestions)))
                  }
                  className="text-xs font-semibold text-larder-700 underline-offset-2 hover:underline dark:text-larder-300"
                >
                  {picked.size === suggestions.length ? 'Clear' : 'Add all'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => {
                  const on = picked.has(s)
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setPicked((prev) => {
                          const next = new Set(prev)
                          if (next.has(s)) next.delete(s)
                          else next.add(s)
                          return next
                        })
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-sm transition-colors ${
                        on
                          ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-500 dark:text-larder-950'
                          : 'border-larder-200 bg-white text-larder-800 hover:bg-larder-100 dark:border-larder-700 dark:bg-larder-900 dark:text-larder-200 dark:hover:bg-larder-800'
                      }`}
                    >
                      {on ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
                      {s}
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-larder-600 dark:text-larder-400">
                {picked.size > 0
                  ? `${picked.size} picked. Anything already on your list is linked, not added twice.`
                  : 'Tap what you need. You can add more any time.'}
              </p>
            </div>
          ) : null}

          {/* ── Pick items already on the main list (shown first!) ────────── */}
          {allItems.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-larder-800 dark:text-larder-200">
                  Include items from your main list
                </span>
                <span className="text-xs font-medium text-larder-600 dark:text-larder-400">
                  {selectedIds.size} selected
                </span>
              </div>

              {allItems.length > 5 ? (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-larder-400"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={itemFilter}
                    onChange={(e) => setItemFilter(e.target.value)}
                    placeholder="Filter existing items…"
                    aria-label="Filter existing items"
                    className="field py-2 pl-9 text-sm"
                  />
                </div>
              ) : null}

              <ul className="scroll-y max-h-44 divide-y divide-larder-100 rounded-xl border border-larder-200 bg-larder-50/50 dark:divide-larder-800 dark:border-larder-800 dark:bg-larder-950/40">
                {filteredExisting.map((item) => {
                  const included = selectedIds.has(item.id)
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleExisting(item.id)}
                        aria-pressed={included}
                        className="flex min-h-tap w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-larder-100/70 dark:hover:bg-larder-800/50"
                      >
                        <span
                          aria-hidden
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            included
                              ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-400 dark:text-larder-950'
                              : 'border-larder-300 dark:border-larder-600'
                          }`}
                        >
                          {included ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                        </span>
                        <span aria-hidden className="shrink-0 text-sm">
                          {CATEGORY_EMOJI[toCategory(item.category)]}
                        </span>
                        <span
                          className={`min-w-0 flex-1 truncate ${
                            item.checked ? 'line-through opacity-50' : 'text-larder-950 dark:text-larder-50'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.quantity ? (
                          <span className="shrink-0 rounded bg-larder-200/70 px-1.5 py-0.5 text-xs text-larder-700 dark:bg-larder-800 dark:text-larder-300">
                            {item.quantity}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
                {filteredExisting.length === 0 ? (
                  <li className="px-3 py-4 text-center text-xs text-larder-500">
                    Nothing matches “{itemFilter}”.
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}

          {/* ── Add brand-new ingredients ─────────────────────────────────── */}
          <div className="space-y-1.5">
            <label
              htmlFor="sublist-ingredients"
              className="block text-sm font-medium text-larder-800 dark:text-larder-200"
            >
              {isRecipe ? 'Add ingredients not on your list yet' : 'Add other things'} (optional)
            </label>
            <textarea
              id="sublist-ingredients"
              rows={2}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder={isRecipe ? 'e.g. tortilla chips, cheddar cheese, salsa, jalapeños…' : 'e.g. gift for Mum, batteries, tape…'}
              className="field min-h-[64px] resize-y py-2.5 text-sm leading-snug"
            />
            <p className="text-xs text-larder-600 dark:text-larder-400">
              {parsedPreview.length > 0
                ? `Will add ${parsedPreview.length} ${parsedPreview.length === 1 ? things.slice(0, -1) : things} to ${name.trim() || (isRecipe ? 'this dish' : 'this list')} and your main list.`
                : `Separate ${things} with commas or new lines, or add them from the bottom bar later.`}
            </p>
          </div>

          {/* ── Delete controls when editing ──────────────────────────────── */}
          {sublist && onDelete ? (
            confirmDeleteMode ? (
              <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50/70 p-3 dark:border-red-900/70 dark:bg-red-950/30">
                <p className="text-xs font-medium text-red-900 dark:text-red-200">
                  Remove “{sublist.name}”? Choose what happens to its items on the main list:
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(sublist, false)
                      sheet.close()
                    }}
                    className="btn-secondary flex-1 text-xs font-semibold text-red-700 dark:text-red-300"
                  >
                    Remove list, keep items
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(sublist, true)
                      sheet.close()
                    }}
                    className="btn-danger flex-1 text-xs"
                  >
                    Remove list &amp; its items
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMode(false)}
                  className="btn-ghost w-full text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : null
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            {sublist && onDelete && !confirmDeleteMode ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteMode(true)}
                className="btn-secondary shrink-0 gap-2 text-red-600 dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                Remove
              </button>
            ) : null}
            <button type="submit" className="btn-primary min-w-[8rem] flex-1">
              {sublist ? 'Save changes' : isRecipe ? 'Create recipe' : 'Create list'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
