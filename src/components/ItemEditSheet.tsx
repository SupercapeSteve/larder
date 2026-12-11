import { useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Plus, Tag, Trash2, X } from 'lucide-react'
import { TextField } from '@/components/ui'
import { useScrollLock } from '@/hooks/useScrollLock'
import { SheetGrabber, useSheet } from '@/components/sheet'
import { CATEGORY_EMOJI, GROCERY_CATEGORIES, SHOPPING_CATEGORIES, toCategory } from '@/lib/categories'
import { currencySymbol, linkHost, moneyInput, normaliseLink, parseMoney } from '@/lib/money'
import { DEFAULT_SUBLIST_EMOJI } from '@/lib/sublists'
import { ItemPhotoField } from '@/components/ItemPhoto'
import type { Item, Sublist } from '@/types/database'
import type { ItemEdits } from '@/hooks/useItems'

type ItemEditSheetProps = {
  item: Item | null
  /** Household currency (ISO code) for the price field. */
  currency?: string
  /** Names offered for "For" (household members, people already used). */
  people?: readonly string[]
  /** Stores already used in this household. */
  stores?: readonly string[]
  sublists?: readonly Sublist[]
  itemSublistIds?: ReadonlySet<string>
  onSave: (item: Item, edits: ItemEdits, nextSublistIds?: ReadonlySet<string>) => void
  onDelete: (item: Item) => void
  onNewSublist?: (forItem: Item) => void
  onClose: () => void
}

export function ItemEditSheet({
  item,
  currency = 'USD',
  people = [],
  stores = [],
  sublists = [],
  itemSublistIds,
  onSave,
  onDelete,
  onNewSublist,
  onClose,
}: ItemEditSheetProps) {
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [category, setCategory] = useState<string>('Other')
  const [note, setNote] = useState('')
  const [price, setPrice] = useState('')
  const [forWhom, setForWhom] = useState('')
  const [store, setStore] = useState('')
  const [link, setLink] = useState('')
  const [priceError, setPriceError] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedSublists, setSelectedSublists] = useState<Set<string>>(new Set())
  const [nameError, setNameError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  // Reset only when a different item opens. The list re-renders all the time
  // (realtime, refetches) and passes a fresh Set each time; resetting on that
  // wiped whatever was being typed.
  const itemKey = item?.id ?? null
  useEffect(() => {
    if (!item) return
    setPrice(moneyInput(item.price))
    setForWhom(item.for_whom ?? '')
    setStore(item.store ?? '')
    setLink(item.link ?? '')
    setPriceError(null)
    setLinkError(null)
    setShowDetails(Boolean(item.price != null || item.for_whom || item.store || item.link))
    setName(item.name)
    setQuantity(item.quantity ?? '')
    setCategory(toCategory(item.category))
    setNote(item.note ?? '')
    setSelectedSublists(new Set(itemSublistIds ?? []))
    setNameError(null)
    // Do not autofocus: on iOS that yanks the keyboard up over the sheet the
    // instant it opens, hiding the fields the user was aiming for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey])

  useEffect(() => {
    if (!item) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [item, onClose])

  useScrollLock(item !== null)

  const sheet = useSheet(item !== null, onClose)

  if (!item) return null

  function toggleSublist(sublistId: string) {
    setSelectedSublists((prev) => {
      const next = new Set(prev)
      if (next.has(sublistId)) next.delete(sublistId)
      else next.add(sublistId)
      return next
    })
  }

  function save() {
    if (!item) return
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      setNameError('An item needs a name.')
      nameRef.current?.focus()
      return
    }
    const parsedPrice = parseMoney(price)
    if (parsedPrice === undefined) {
      setShowDetails(true)
      setPriceError('Type a price like 12.50.')
      return
    }
    const parsedLink = normaliseLink(link)
    if (parsedLink === undefined) {
      setShowDetails(true)
      setLinkError('That doesn’t look like a web link.')
      return
    }
    const clean = (v: string) => (v.trim().length > 0 ? v.trim().slice(0, 60) : null)
    onSave(
      item,
      {
        name: trimmed.slice(0, 200),
        quantity: quantity.trim().length > 0 ? quantity.trim() : null,
        category,
        note: note.trim().length > 0 ? note.trim() : null,
        price: parsedPrice,
        for_whom: clean(forWhom),
        store: clean(store),
        link: parsedLink,
      },
      selectedSublists,
    )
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
        aria-labelledby="edit-item-title"
        className={`safe-bottom animate-sheet-in scroll-y relative max-h-[calc(var(--app-height,100dvh)-0.75rem)] w-full max-w-md rounded-t-3xl bg-white p-4 shadow-2xl dark:bg-larder-900 min-[380px]:p-5 sm:m-3 sm:max-h-[calc(var(--app-height,100dvh)-2rem)] sm:rounded-2xl ${sheet.panelClass}`}
      style={sheet.panelStyle}
      >
        {/* Reads as a bottom sheet at a glance, and marks the drag affordance
            people instinctively reach for. */}
        <SheetGrabber {...sheet.grabber} />

        <div className="mb-3 flex items-center justify-between gap-2">
          <h2
            id="edit-item-title"
            className="truncate text-lg font-semibold text-larder-950 dark:text-larder-50"
          >
            Edit item
          </h2>
          <button
            type="button"
            onClick={sheet.close}
            className="tap -mr-2 shrink-0 rounded-xl text-larder-500"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-3.5">
          <TextField
            ref={nameRef}
            label="Name"
            value={name}
            maxLength={200}
            onChange={(e) => setName(e.target.value)}
            error={nameError}
          />

          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <TextField
              label="Quantity"
              placeholder="2, 500g, a bunch…"
              value={quantity}
              maxLength={40}
              onChange={(e) => setQuantity(e.target.value)}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="edit-category"
                className="block text-sm font-medium text-larder-800 dark:text-larder-200"
              >
                Aisle or department
              </label>
              <select
                id="edit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field"
              >
                <optgroup label="Groceries">
                  {GROCERY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_EMOJI[c]} {c}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other shopping">
                  {SHOPPING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_EMOJI[c]} {c}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <TextField
            label="Note"
            placeholder="The oat one, not the almond one"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
          />

          {/* Photos are readable by the whole household, so not on "Only me" items. */}
          {item.private_to ? null : <ItemPhotoField item={item} />}

          {/* ── Price, who it's for, where to buy it ─────────────────────── */}
          {showDetails ? (
            <div className="space-y-3 rounded-2xl border border-larder-200 p-3 dark:border-larder-800">
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="edit-price" className="block text-sm font-medium text-larder-800 dark:text-larder-200">
                    Price
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-larder-500" aria-hidden>
                      {currencySymbol(currency)}
                    </span>
                    <input
                      id="edit-price"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0.00"
                      value={price}
                      maxLength={16}
                      onChange={(e) => {
                        setPrice(e.target.value)
                        if (priceError) setPriceError(null)
                      }}
                      aria-invalid={priceError ? true : undefined}
                      aria-describedby={priceError ? 'edit-price-error' : 'edit-price-hint'}
                      className={`field ${currencySymbol(currency).length > 1 ? 'pl-12' : 'pl-7'} ${priceError ? 'border-red-500 dark:border-red-500' : ''}`}
                    />
                  </div>
                  {priceError ? (
                    <p id="edit-price-error" role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">{priceError}</p>
                  ) : (
                    <p id="edit-price-hint" className="text-xs text-larder-600 dark:text-larder-400">For the whole line.</p>
                  )}
                </div>
                <TextField
                  label="For"
                  placeholder="Mia, Dad, the office…"
                  value={forWhom}
                  maxLength={60}
                  list="edit-people"
                  autoComplete="off"
                  onChange={(e) => setForWhom(e.target.value)}
                />
              </div>
              <TextField
                label="Store"
                placeholder="Kmart, Bunnings, online…"
                value={store}
                maxLength={60}
                list="edit-stores"
                autoComplete="off"
                onChange={(e) => setStore(e.target.value)}
              />
              <div className="space-y-1.5">
                <TextField
                  label="Link"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="https://…"
                  value={link}
                  maxLength={500}
                  error={linkError}
                  onChange={(e) => {
                    setLink(e.target.value)
                    if (linkError) setLinkError(null)
                  }}
                />
                {item.link && !linkError && link.trim() === item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-larder-700 underline-offset-2 hover:underline dark:text-larder-300"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    Open {linkHost(item.link)}
                  </a>
                ) : null}
              </div>
              <datalist id="edit-people">
                {people.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <datalist id="edit-stores">
                {stores.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="btn-secondary w-full gap-2 text-sm"
            >
              <Tag className="h-4 w-4" aria-hidden />
              Add price, who it’s for, store or link
            </button>
          )}

          {/* ── Sub-list assignment ───────────────────────────────────────── */}
          {sublists.length > 0 || onNewSublist ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-larder-800 dark:text-larder-200">
                Lists
              </span>
              <div className="flex flex-wrap gap-1.5">
                {sublists.filter((s) => !item.private_to || s.private_to).map((sublist) => {
                  const active = selectedSublists.has(sublist.id)
                  return (
                    <button
                      key={sublist.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSublist(sublist.id)}
                      className={`inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-larder-600 bg-larder-600 text-white dark:border-larder-400 dark:bg-larder-500 dark:text-larder-950'
                          : 'border-larder-200 bg-larder-50 text-larder-800 hover:bg-larder-100 dark:border-larder-700 dark:bg-larder-800/70 dark:text-larder-200'
                      }`}
                    >
                      <span aria-hidden>{sublist.emoji ?? DEFAULT_SUBLIST_EMOJI}</span>
                      <span className="truncate">{sublist.name}</span>
                      {active ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} aria-hidden /> : null}
                    </button>
                  )
                })}
                {onNewSublist ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = item
                      sheet.close()
                      onNewSublist(target)
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-dashed border-larder-300 px-3 py-1.5 text-xs font-medium text-larder-600 hover:bg-larder-100 dark:border-larder-700 dark:text-larder-400 dark:hover:bg-larder-800"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    New list
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onDelete(item)
              sheet.close()
            }}
            className="btn-secondary shrink-0 gap-2 text-red-600 dark:text-red-400"
            aria-label={`Delete ${item.name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </button>
          <button type="button" onClick={save} className="btn-primary min-w-[7rem] flex-1">
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
