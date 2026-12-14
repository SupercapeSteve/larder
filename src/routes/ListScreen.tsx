import { useCallback, useEffect, useMemo, useRef, useState, Fragment } from 'react'
import { animateList, pauseListMotion } from '@/lib/listMotion'
import { useParams, useSearchParams } from 'react-router-dom'
import { Link, useTransitionNavigate } from '@/components/Link'
import {
  ChevronDown,
  Eye,
  History,
  LayoutGrid,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { StaplesSheet } from '@/components/StaplesSheet'
import { SublistSheet, type SublistFormSubmit } from '@/components/SublistSheet'
import { HouseholdSwitcher } from '@/components/HouseholdSwitcher'
import { Tour, TourOffer, markTourOffered, useTourOffer } from '@/components/Tour'
import { TemplatePicker } from '@/components/TemplatePicker'
import { ProgressRing } from '@/components/ProgressRing'
import { lastListOf, listFromSearch, rememberList } from '@/lib/lastList'
import { templateFor, type ListTemplate } from '@/lib/listTemplates'
import { currencyOf, formatMoney } from '@/lib/money'
import { itemMatcher } from '@/lib/search'
import { useAuth, useProfile } from '@/hooks/useAuth'
import { useForgetStaple, usePurchaseHistory } from '@/hooks/usePurchaseHistory'
import { AppShell } from '@/components/AppShell'
import { AddItemBar } from '@/components/AddItemBar'
import { ItemRow } from '@/components/ItemRow'
import { ItemEditSheet } from '@/components/ItemEditSheet'
import { usePhotoSweep } from '@/hooks/useItemPhotos'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { Tip } from '@/components/Tip'
import { ErrorState } from '@/components/ErrorState'
import { useToast } from '@/components/Toast'
import { useHouseholds, useDefaultList, useMembers } from '@/hooks/useHouseholds'
import {
  draftFromInput,
  useAddItem,
  useClearChecked,
  useDeleteItem,
  useItems,
  useRestoreItems,
  useToggleItem,
  useUpdateItem,
  type ItemEdits,
} from '@/hooks/useItems'
import {
  prepareSublistDraft,
  useCreateSublist,
  useDeleteSublist,
  useLinkSublistItem,
  useRestoreSublistLinks,
  useSublistLinks,
  useSublists,
  useShareSublist,
  useUnlinkSublistItem,
  useUpdateSublist,
} from '@/hooks/useSublists'
import { useRealtimeItems } from '@/hooks/useRealtimeItems'
import { useRealtimeProfiles } from '@/hooks/useRealtimeProfiles'
import { useCategoryRules, useSaveCategoryRule } from '@/hooks/useCategoryRules'
import { usePreferences } from '@/hooks/usePreferences'
import {
  CATEGORY_DESCRIPTION,
  CATEGORY_EMOJI,
  CATEGORY_ORDER,
  isGrocery,
  toCategory,
  type Category,
} from '@/lib/categories'
import { DEFAULT_SUBLIST_EMOJI } from '@/lib/sublists'
import { can } from '@/lib/permissions'
import { LAST_HOUSEHOLD_KEY, writeLocal } from '@/lib/storage'
import { useQueryClient } from '@tanstack/react-query'
import type { Item, Sublist } from '@/types/database'

type FixedView = 'all' | 'groceries' | 'shopping' | 'mine' | 'siri' | 'today'
/** Fixed views, plus one per store ("store:kmart") and per person ("for:mia"). */
type QuickView = FixedView | `store:${string}` | `for:${string}`

const detailKey = (value: string | null | undefined) => (value ?? '').trim().toLowerCase()

const QUICK_VIEWS: ReadonlyArray<{ id: FixedView; label: string }> = [
  { id: 'all', label: 'Everything' },
  { id: 'groceries', label: '🥬 Groceries' },
  { id: 'shopping', label: '🛍️ Other shopping' },
  { id: 'mine', label: 'Added by me' },
  { id: 'today', label: 'New today' },
  { id: 'siri', label: 'From Siri' },
]

export default function ListScreen() {
  const { householdId } = useParams<{ householdId: string }>()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { preferences } = usePreferences()
  const { user } = useAuth()
  const { data: myProfile } = useProfile()

  const householdsQuery = useHouseholds()
  const listQuery = useDefaultList(householdId)
  const list = listQuery.list
  const membersQuery = useMembers(householdId)
  const itemsQuery = useItems(list?.id)
  const sublistsQuery = useSublists(list?.id)
  const sublistLinksQuery = useSublistLinks(list?.id)
  const { status: connection } = useRealtimeItems(list?.id)
  useRealtimeProfiles(householdId)
  const rules = useCategoryRules(householdId).data ?? []
  const saveRule = useSaveCategoryRule(householdId ?? '')
  const staples = usePurchaseHistory(householdId).data ?? []
  const forgetStaple = useForgetStaple(householdId ?? '')

  const listId = list?.id ?? ''
  const addItem = useAddItem(listId)
  const toggleItem = useToggleItem(listId)
  const updateItem = useUpdateItem(listId)
  const deleteItem = useDeleteItem(listId)
  const restoreItems = useRestoreItems(listId)
  const clearChecked = useClearChecked(listId)

  const createSublist = useCreateSublist(listId)
  const updateSublist = useUpdateSublist(listId)
  const shareSublist = useShareSublist(listId)
  const deleteSublist = useDeleteSublist(listId)
  const linkSublistItem = useLinkSublistItem(listId)
  const unlinkSublistItem = useUnlinkSublistItem(listId)
  const restoreSublistLinks = useRestoreSublistLinks(listId)

  const [query, setQuery] = useState('')
  const [view, setView] = useState<QuickView>('all')
  const [searchParams] = useSearchParams()
  const navigate = useTransitionNavigate()
  // Opens on the list asked for (?list=, from the tiles), else the one this
  // household was last on. The router is not involved after that: switching
  // pills must not animate the screen or fill the history.
  const [activeSublistId, setActiveSublistId] = useState<string | null>(() => {
    const asked = listFromSearch(searchParams)
    if (asked !== undefined) return asked
    return householdId ? lastListOf(householdId) : null
  })
  const [sublistModal, setSublistModal] = useState<
    | { open: false }
    | {
        open: true
        sublist: Sublist | null
        seedItem: Item | null
        template?: ListTemplate | null
        /** Opened from the tiles' "New list": cancelling goes back there. */
        fromTiles?: boolean
      }
  >(() => {
    const t = templateFor(searchParams.get('new'))
    return t ? { open: true, sublist: null, seedItem: null, template: t, fromTiles: true } : { open: false }
  })
  const savedSublist = useRef(false)
  const [pickingTemplate, setPickingTemplate] = useState(false)
  const [switchingHousehold, setSwitchingHousehold] = useState(false)

  // The guided tour: started from Settings (?tour=1), or offered once.
  const [touring, setTouring] = useState(() => searchParams.get('tour') === '1')
  const [offerClosed, setOfferClosed] = useState(false)
  const screenReady =
    Boolean(householdsQuery.data?.some((h) => h.id === householdId)) && !listQuery.isPending && !itemsQuery.isPending && !membersQuery.isPending
  const offerDue = useTourOffer(user?.id ?? null, screenReady && !touring)
  const isNewAccount = user?.created_at ? Date.now() - Date.parse(user.created_at) < 3 * 86_400_000 : false
  const closeOffer = useCallback(() => {
    if (user) markTourOffered(user.id)
    setOfferClosed(true)
  }, [user])
  const [showStaples, setShowStaples] = useState(false)
  const [editing, setEditing] = useState<Item | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [showChecked, setShowChecked] = useState(true)
  const [confirmClear, setConfirmClear] = useState(false)

  const household = householdsQuery.data?.find((h) => h.id === householdId)
  const sublists = sublistsQuery.data ?? []
  const sublistLinks = sublistLinksQuery.data ?? []

  // Remembered so a cold start lands straight back on this list rather than
  // the picker. In an effect, not in render — render must stay side-effect free.
  useEffect(() => {
    if (household) writeLocal(LAST_HOUSEHOLD_KEY, household.id)
  }, [household])

  useEffect(() => {
    if (!searchParams.has('new') && !searchParams.has('list') && !searchParams.has('tour')) return
    const url = new URL(window.location.href)
    url.searchParams.delete('new')
    url.searchParams.delete('list')
    url.searchParams.delete('tour')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reopen here next time (unless Settings says open on the tiles).
  useEffect(() => {
    if (householdId && !sublistsQuery.isPending) rememberList(householdId, activeSublistId)
  }, [householdId, activeSublistId, sublistsQuery.isPending])

  // If the currently viewed sub-list was deleted on another phone, fall back
  // gracefully to the main list rather than stranding the user on an empty view.
  const activeSublist = useMemo(
    () => (activeSublistId ? (sublists.find((s) => s.id === activeSublistId) ?? null) : null),
    [activeSublistId, sublists],
  )
  useEffect(() => {
    if (activeSublistId && !sublistsQuery.isPending && !activeSublist) {
      setActiveSublistId(null)
    }
  }, [activeSublistId, activeSublist, sublistsQuery.isPending])

  // Fast lookups between items and sub-lists.
  const { sublistsByItem, itemIdsBySublist } = useMemo(() => {
    const byId = new Map(sublists.map((s) => [s.id, s]))
    const byItem = new Map<string, Sublist[]>()
    const bySublist = new Map<string, Set<string>>()

    for (const link of sublistLinks) {
      const sub = byId.get(link.sublist_id)
      if (!sub) continue
      const itemSubs = byItem.get(link.item_id)
      if (itemSubs) itemSubs.push(sub)
      else byItem.set(link.item_id, [sub])

      const set = bySublist.get(link.sublist_id)
      if (set) set.add(link.item_id)
      else bySublist.set(link.sublist_id, new Set([link.item_id]))
    }

    return { sublistsByItem: byItem, itemIdsBySublist: bySublist }
  }, [sublists, sublistLinks])

  const memberFor = useMemo(() => {
    const byId = new Map(
      (membersQuery.data ?? []).map((m) => [
        m.userId,
        {
          displayName: m.isYou ? 'you' : m.displayName,
          avatarEmoji: m.avatarEmoji,
          avatarColor: m.avatarColor,
          avatarUrl: m.avatarUrl,
        },
      ]),
    )
    return (userId: string | null) => (userId ? (byId.get(userId) ?? null) : null)
  }, [membersQuery.data])

  const allItems = itemsQuery.data ?? []

  // Deleted items keep their photo for Undo; once a day an editor's device
  // clears photos nothing points at (checked against the server).
  usePhotoSweep(list?.id, household ? can(household.role, 'editItems') : false)

  // Scope items to the active sub-list (if any) BEFORE applying search.
  // Search narrows what is rendered, never what is counted or cleared —
  // acting on a search-filtered view would let somebody clear items they cannot see.
  const scopedItems = useMemo(() => {
    if (!activeSublist) return allItems
    const memberIds = itemIdsBySublist.get(activeSublist.id)
    if (!memberIds) return []
    return allItems.filter((i) => memberIds.has(i.id))
  }, [allItems, activeSublist, itemIdsBySublist])

  // Quick views and search narrow what is shown, like search always has.
  const viewCounts = useMemo(() => {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    const myId = user?.id ?? null
    return {
      all: scopedItems.length,
      groceries: scopedItems.filter((i) => isGrocery(toCategory(i.category))).length,
      shopping: scopedItems.filter((i) => !isGrocery(toCategory(i.category))).length,
      mine: myId ? scopedItems.filter((i) => i.added_by === myId).length : 0,
      siri: scopedItems.filter((i) => i.source === 'siri').length,
      today: scopedItems.filter((i) => Date.parse(i.created_at) >= dayAgo).length,
    } satisfies Record<FixedView, number>
  }, [scopedItems, user?.id])

  // A chip per store and per person, once anything on the list has one.
  const detailViews = useMemo(() => {
    const tally = (field: 'store' | 'for_whom', prefix: 'store' | 'for') => {
      const byKey = new Map<string, { id: QuickView; label: string; count: number }>()
      for (const i of scopedItems) {
        const key = detailKey(i[field])
        if (!key) continue
        const entry = byKey.get(key)
        if (entry) entry.count++
        else byKey.set(key, { id: `${prefix}:${key}` as QuickView, label: (i[field] ?? '').trim(), count: 1 })
      }
      return [...byKey.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    }
    return { stores: tally('store', 'store'), people: tally('for_whom', 'for') }
  }, [scopedItems])

  const currency = currencyOf(household)
  // What the priced things on this list add up to, and how much is in the basket.
  const spend = useMemo(() => {
    let total = 0
    let inBasket = 0
    let priced = 0
    for (const i of scopedItems) {
      if (i.price == null) continue
      priced++
      total += i.price
      if (i.checked) inBasket += i.price
    }
    // Cents, so a total that exactly meets the budget never reads "$0.00 over".
    const cents = (n: number) => Math.round(n * 100) / 100
    return { total: cents(total), inBasket: cents(inBasket), priced }
  }, [scopedItems])

  // Offered in the item sheet: housemates and people/stores already used.
  const peopleSuggestions = useMemo(() => {
    const names = (membersQuery.data ?? []).filter((m) => !m.isYou && m.displayName !== 'Someone').map((m) => m.displayName)
    for (const i of allItems) if (i.for_whom?.trim()) names.push(i.for_whom.trim())
    return [...new Set(names)]
  }, [membersQuery.data, allItems])
  const storeSuggestions = useMemo(
    () => [...new Set(allItems.map((i) => i.store?.trim() ?? '').filter(Boolean))].sort(),
    [allItems],
  )

  const items = useMemo(() => {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    const inView = scopedItems.filter((i) =>
      view.startsWith('store:')
        ? detailKey(i.store) === view.slice(6)
        : view.startsWith('for:')
          ? detailKey(i.for_whom) === view.slice(4)
          : view === 'groceries'
        ? isGrocery(toCategory(i.category))
        : view === 'shopping'
          ? !isGrocery(toCategory(i.category))
          : view === 'mine'
        ? i.added_by === (user?.id ?? null)
        : view === 'siri'
          ? i.source === 'siri'
          : view === 'today'
            ? Date.parse(i.created_at) >= dayAgo
            : true,
    )
    const match = itemMatcher(query)
    if (!match) return inView
    return inView.filter(
      (i) =>
        match({
          name: i.name,
          note: [i.note, i.store, i.for_whom].filter(Boolean).join(' ') || null,
          category: i.category,
          quantity: i.quantity,
          source: i.source,
          dishes: (sublistsByItem.get(i.id) ?? []).map((sub) => sub.name),
          addedBy: memberFor(i.added_by)?.displayName ?? null,
        }) !== null,
    )
  }, [scopedItems, view, query, user?.id, sublistsByItem, memberFor])

  const filtering = query.trim().length > 0 || view !== 'all'
  useEffect(() => {
    pauseListMotion(filtering)
  }, [filtering])

  const onListNames = useMemo(() => {
    const basis = activeSublist ? scopedItems : allItems
    return new Set(basis.map((i) => i.name.trim().toLowerCase()))
  }, [allItems, scopedItems, activeSublist])

  const { groups, checkedItems, flat } = useMemo(
    () => arrangeItems(items, preferences.groupByCategory, preferences.autoCollapseChecked),
    [items, preferences.groupByCategory, preferences.autoCollapseChecked],
  )

  const outstanding = scopedItems.filter((i) => !i.checked).length
  const checkedInScope = useMemo(() => scopedItems.filter((i) => i.checked), [scopedItems])

  function toggleCollapsed(key: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  /** Insert or link a single parsed phrase, optionally attaching to `targetSublist`. */
  function addSinglePhrase(
    raw: string,
    targetSublist: Sublist | null,
    silentDuplicate = false,
    allowSameAsSublist = false,
  ) {
    if (!listId) return
    const draft = draftFromInput(queryClient, listId, raw, rules)
    if (!draft) return

    // Guard against accidentally typing the sub-list's own title (e.g. "Nachos"
    // while inside the "Nachos" sub-list), which creates a grocery item named
    // after the sub-list itself instead of an ingredient.
    if (
      targetSublist &&
      !allowSameAsSublist &&
      draft.name.trim().toLowerCase() === targetSublist.name.trim().toLowerCase()
    ) {
      showToast({
        message: `You're in ${targetSublist.name}. Type what it needs.`,
        action: {
          label: `Add "${draft.name}" anyway`,
          onAct: () => addSinglePhrase(raw, targetSublist, silentDuplicate, true),
        },
      })
      return
    }

    // An "Only me" item can't join a shared list, so it doesn't count as a match there.
    const existing = allItems.find(
      (i) =>
        i.name.trim().toLowerCase() === draft.name.trim().toLowerCase() && fitsList(i, targetSublist),
    )

    if (existing) {
      // If we are inside a sub-list and the item is already on the main list
      // without belonging to this sub-list yet, link it rather than duplicating!
      if (targetSublist) {
        const alreadyInSublist = itemIdsBySublist.get(targetSublist.id)?.has(existing.id) ?? false
        if (!alreadyInSublist) {
          linkSublistItem.mutate(
            { sublistId: targetSublist.id, itemId: existing.id },
            {
              onError: (error) =>
                showToast({ message: (error as Error).message, tone: 'error' }),
            },
          )
          if (existing.checked) onToggle(existing)
          if (!silentDuplicate) {
            showToast({ message: `Added ${existing.name} to ${targetSublist.name}.` })
          }
          return
        }
      }

      if (existing.checked) onToggle(existing)
      if (!silentDuplicate) {
        showToast({
          message: existing.checked
            ? `${existing.name} was ticked off — back on the list.`
            : `${existing.name} is already on the list.`,
          action: {
            label: 'Add anyway',
            onAct: () => {
              addItem.mutate(
                { ...draft, sublistId: targetSublist?.id ?? null, private: Boolean(targetSublist?.private_to) },
                {
                  onError: (error) =>
                    showToast({ message: (error as Error).message, tone: 'error' }),
                },
              )
            },
          },
        })
      }
      return
    }

    addItem.mutate(
      { ...draft, sublistId: targetSublist?.id ?? null, private: Boolean(targetSublist?.private_to) },
      {
        onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
      },
    )
  }

  function onAdd(raw: string) {
    if (!listId) return
    const parts = raw
      .split(/[,;\r\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    if (parts.length === 0) return
    if (parts.length === 1) {
      addSinglePhrase(parts[0], activeSublist, false)
      return
    }

    let floor = Date.now()
    for (const part of parts) {
      const draft = draftFromInput(queryClient, listId, part, rules, floor)
      if (!draft) continue
      floor = draft.sort_order + 1
      const existing = allItems.find(
        (i) =>
          i.name.trim().toLowerCase() === draft.name.trim().toLowerCase() && fitsList(i, activeSublist),
      )
      if (existing) {
        if (existing.checked) onToggle(existing)
        if (activeSublist && !(itemIdsBySublist.get(activeSublist.id)?.has(existing.id) ?? false)) {
          linkSublistItem.mutate({ sublistId: activeSublist.id, itemId: existing.id })
        }
      } else {
        addItem.mutate(
          { ...draft, sublistId: activeSublist?.id ?? null, private: Boolean(activeSublist?.private_to) },
          {
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          },
        )
      }
    }
    showToast({
      message: `Added ${parts.length} items${activeSublist ? ` to ${activeSublist.name}` : ''}.`,
    })
  }

  function onDelete(item: Item) {
    if (household && !can(household.role, 'editItems')) return
    const savedLinks = sublistLinks.filter((l) => l.item_id === item.id)

    deleteItem.mutate(item, {
      onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
    })
    showToast({
      message: `Deleted ${item.name}.`,
      action: {
        label: 'Undo',
        onAct: () => {
          restoreItems.mutate([item], {
            onSuccess: () => {
              if (savedLinks.length > 0) restoreSublistLinks.mutate(savedLinks)
            },
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        },
      },
    })
  }

  /** Can this item go on that list? "Only me" items stay off shared lists. */
  function fitsList(item: Item, target: Sublist | null | undefined): boolean {
    return !target || !item.private_to || Boolean(target.private_to)
  }

  // Always through here, never a bare mutate(). A rejected toggle rolls the
  // optimistic update back, and without a message that reads as "the checkbox
  // is broken" rather than "the server said no".
  function onToggle(item: Item) {
    if (household && !can(household.role, 'checkItems')) return
    toggleItem.mutate(
      { item, checked: !item.checked },
      { onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }) },
    )
  }

  function onSaveEdits(item: Item, edits: ItemEdits, nextSublistIds?: ReadonlySet<string>) {
    updateItem.mutate(
      { item, edits },
      { onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }) },
    )

    // Changing the aisle by hand is a correction — remember it, so the same
    // thing is filed properly next shop instead of needing the same fix again.
    // Never for an "Only me" item: household rules are visible to everyone.
    if (edits.category && edits.category !== item.category && householdId && !item.private_to) {
      saveRule.mutate({ keyword: edits.name, category: edits.category })
    }

    if (nextSublistIds) {
      const currentIds = new Set(
        sublistLinks.filter((l) => l.item_id === item.id).map((l) => l.sublist_id),
      )
      for (const sid of nextSublistIds) {
        if (!currentIds.has(sid)) {
          linkSublistItem.mutate(
            { sublistId: sid, itemId: item.id },
            { onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }) },
          )
        }
      }
      for (const sid of currentIds) {
        if (!nextSublistIds.has(sid)) {
          unlinkSublistItem.mutate(
            { sublistId: sid, itemId: item.id },
            { onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }) },
          )
        }
      }
    }
  }

  function onSaveSublistSheet(payload: SublistFormSubmit) {
    if (!listId || !sublistModal.open) return
    savedSublist.current = true
    const editingSub = sublistModal.sublist
    const targetPrivate = editingSub ? Boolean(editingSub.private_to) : payload.private
    const onErr = (error: unknown) =>
      showToast({ message: (error as Error).message, tone: 'error' })

    // Split raw ingredient phrases into existing main-list matches vs brand-new items.
    const extraMatchedIds = new Set<string>()
    const newItemDrafts: Array<
      NonNullable<ReturnType<typeof draftFromInput>>
    > = []

    let floor = Date.now()
    for (const phrase of payload.rawIngredients) {
      const draft = draftFromInput(queryClient, listId, phrase, rules, floor)
      if (!draft) continue
      floor = draft.sort_order + 1

      const match = allItems.find(
        (i) =>
          i.name.trim().toLowerCase() === draft.name.trim().toLowerCase() &&
          (targetPrivate || !i.private_to),
      )
      if (match) {
        if (match.checked) onToggle(match)
        extraMatchedIds.add(match.id)
      } else {
        newItemDrafts.push(draft)
      }
    }

    const desiredExistingIds = new Set([...payload.selectedItemIds, ...extraMatchedIds])

    if (editingSub) {
      const currentSet = itemIdsBySublist.get(editingSub.id) ?? new Set<string>()
      updateSublist.mutate(
        {
          sublist: editingSub,
          edits: { name: payload.name, emoji: payload.emoji, note: payload.note, budget: payload.budget },
        },
        { onError: onErr },
      )

      for (const itemId of desiredExistingIds) {
        if (!currentSet.has(itemId)) {
          linkSublistItem.mutate({ sublistId: editingSub.id, itemId }, { onError: onErr })
        }
      }
      for (const itemId of currentSet) {
        if (!payload.selectedItemIds.has(itemId) && !extraMatchedIds.has(itemId)) {
          unlinkSublistItem.mutate({ sublistId: editingSub.id, itemId }, { onError: onErr })
        }
      }
      for (const draft of newItemDrafts) {
        addItem.mutate({ ...draft, sublistId: editingSub.id, private: targetPrivate }, { onError: onErr })
      }

      showToast({ message: `Updated ${payload.name}.` })
      return
    }

    const draft = prepareSublistDraft(queryClient, listId, {
      name: payload.name,
      emoji: payload.emoji,
      note: payload.note,
      template: payload.template,
      budget: payload.budget,
      private: payload.private,
    })
    if (!draft) return

    // One atomic mutation: populates the sub-list, new items, and all links in
    // cache at 0ms, and commits `sublists` → `items` → `sublist_items` in order.
    setActiveSublistId(draft.id)
    createSublist.mutate(
      {
        draft,
        itemIds: [...desiredExistingIds],
        newItems: newItemDrafts,
      },
      {
        onError: (error) => {
          setActiveSublistId(null)
          onErr(error)
        },
      },
    )
    showToast({ message: `Created ${payload.emoji} ${payload.name}.` })
  }

  function onDeleteSublist(sublist: Sublist, alsoDeleteItems: boolean) {
    const memberIds = itemIdsBySublist.get(sublist.id) ?? new Set<string>()
    const memberItems = allItems.filter((i) => memberIds.has(i.id))

    if (activeSublistId === sublist.id) setActiveSublistId(null)

    deleteSublist.mutate(sublist, {
      onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
    })

    if (alsoDeleteItems && memberItems.length > 0) {
      clearChecked.mutate(memberItems, {
        onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
      })
      showToast({
        message: `Removed ${sublist.name} and ${memberItems.length} ${
          memberItems.length === 1 ? 'item' : 'items'
        }.`,
      })
    } else {
      showToast({ message: `Removed ${sublist.name}. Items stayed on the main list.` })
    }
  }

  function uncheckAllInSublist(sublist: Sublist) {
    const memberIds = itemIdsBySublist.get(sublist.id)
    if (!memberIds) return
    const toUncheck = allItems.filter((i) => memberIds.has(i.id) && i.checked)
    for (const item of toUncheck) {
      toggleItem.mutate(
        { item, checked: false },
        { onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }) },
      )
    }
    if (toUncheck.length > 0) {
      showToast({
        message: `${toUncheck.length} ${toUncheck.length === 1 ? 'item' : 'items'} back on the list for ${sublist.name}.`,
      })
    }
  }

  if (householdsQuery.isError) {
    return (
      <ErrorState
        title="Couldn't load your household"
        message={
          householdsQuery.error instanceof Error ? householdsQuery.error.message : 'Something went wrong.'
        }
        onRetry={() => void householdsQuery.refetch()}
      />
    )
  }

  if (!householdsQuery.isPending && !household) {
    return (
      <ErrorState
        title="Household not found"
        message="You're not a member of this household, or it no longer exists."
      />
    )
  }

  const canAdd = household ? can(household.role, 'addItems') : true
  const canCheck = household ? can(household.role, 'checkItems') : true
  const canEdit = household ? can(household.role, 'editItems') : true

  const me = membersQuery.data?.find((m) => m.isYou)
  const myDisplayName =
    myProfile?.display_name ?? (me && me.displayName !== 'Someone' ? me.displayName : null)
  const myEmoji = myProfile ? myProfile.avatar_emoji : (me?.avatarEmoji ?? null)
  const myColor = myProfile ? myProfile.avatar_color : (me?.avatarColor ?? null)
  const myAvatarUrl = myProfile ? myProfile.avatar_url : (me?.avatarUrl ?? null)

  const header = (
    <div className="shell-header-inner flex min-h-tap items-center gap-1.5 py-2.5 min-[380px]:gap-2 sm:py-3">
      <Link
        to={`/h/${householdId}/lists`}
        className="tap -ml-1.5 shrink-0 rounded-xl transition-transform active:scale-95"
        aria-label="All lists"
        title="All lists"
        data-tour="tiles"
      >
        <span className="icon-tile tile-accent" aria-hidden>
          <LayoutGrid className="h-[18px] w-[18px]" />
        </span>
      </Link>
      <div className="ml-1 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setSwitchingHousehold(true)}
          className="-ml-1 flex max-w-full items-center gap-1 rounded-lg px-1 text-left hover:bg-larder-100 dark:hover:bg-larder-800/70"
          aria-label={`${household?.name ?? 'Household'}. Switch household`}
          data-tour="household"
        >
          <h1 className="truncate text-lg font-bold leading-tight tracking-tight min-[380px]:text-xl">
            {household?.name ?? 'Groceries'}
          </h1>
          <ChevronDown className="h-4 w-4 shrink-0 text-larder-500" aria-hidden />
        </button>
        <ConnectionIndicator status={connection} />
      </div>
      <Link
        to={`/h/${householdId}/household`}
        className="tap shrink-0 rounded-xl text-larder-600 dark:text-larder-400"
        aria-label="Household settings"
        data-tour="household-settings"
      >
        <Settings className="h-5 w-5" aria-hidden />
      </Link>
      <Link
        to="/account"
        className="tap -mr-1.5 shrink-0 gap-2 rounded-xl px-1.5 text-larder-900 hover:bg-larder-100 dark:text-larder-100 dark:hover:bg-larder-800/70"
        aria-label={myDisplayName ? `Your settings (${myDisplayName})` : 'Your settings'}
        data-tour="account"
      >
        <Avatar
          userId={user?.id ?? null}
          displayName={myDisplayName}
          emoji={myEmoji}
          color={myColor}
          imageUrl={myAvatarUrl}
          size="sm"
        />
        {myDisplayName ? (
          <span className="desktop-profile-name max-w-[9.5rem] truncate pr-1 text-sm font-medium">
            {myDisplayName}
          </span>
        ) : null}
      </Link>
    </div>
  )

  const showSearch = allItems.length > 4 || query.length > 0
  const showSublistStrip = sublists.length > 0 || canEdit

  const toolbar =
    showSearch || showSublistStrip ? (
      <div className="space-y-2 pt-2">
        {/* ── Sub-lists pill strip + search (side-by-side on wide screens) ── */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          {showSublistStrip ? (
            <div
              role="tablist"
              aria-label="Lists"
              data-tour="pills"
              className="scroll-x-pills -mx-1 flex min-w-0 items-center gap-1.5 px-1 py-0.5 lg:flex-1"
            >
              {sublists.length > 0 ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSublist === null}
                  onClick={() => setActiveSublistId(null)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    activeSublist === null
                      ? 'border-larder-600 bg-larder-600 text-white shadow-sm dark:border-larder-400 dark:bg-larder-500 dark:text-larder-950'
                      : 'border-larder-200 bg-white text-larder-700 hover:bg-larder-100 dark:border-larder-800 dark:bg-larder-900 dark:text-larder-300 dark:hover:bg-larder-800'
                  }`}
                >
                  <span>Everything</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                      activeSublist === null
                        ? 'bg-white/20 text-white dark:bg-black/15 dark:text-larder-950'
                        : 'bg-larder-100 text-larder-600 dark:bg-larder-800 dark:text-larder-400'
                    }`}
                  >
                    {allItems.filter((i) => !i.checked).length}
                  </span>
                </button>
              ) : null}

              {sublists.map((sub) => {
                const selected = activeSublist?.id === sub.id
                const memberIds = itemIdsBySublist.get(sub.id)
                const subItems = memberIds ? allItems.filter((i) => memberIds.has(i.id)) : []
                const needed = subItems.filter((i) => !i.checked).length
                const allDone = subItems.length > 0 && needed === 0

                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveSublistId(selected ? null : sub.id)}
                    className={`inline-flex min-h-[36px] max-w-[13rem] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-larder-600 bg-larder-600 text-white shadow-sm dark:border-larder-400 dark:bg-larder-500 dark:text-larder-950'
                        : 'border-larder-200 bg-white text-larder-800 hover:bg-larder-100 dark:border-larder-800 dark:bg-larder-900 dark:text-larder-200 dark:hover:bg-larder-800'
                    }`}
                  >
                    <span aria-hidden>{sub.emoji ?? DEFAULT_SUBLIST_EMOJI}</span>
                    <span className="truncate">{sub.name}</span>
                    {sub.private_to ? <Lock className="h-3 w-3 shrink-0 opacity-70" aria-label="Only you" /> : null}
                    <span
                      className={`shrink-0 rounded-full px-1.5 text-[11px] ${
                        selected
                          ? 'bg-white/20 text-white dark:bg-black/15 dark:text-larder-950'
                          : allDone
                            ? 'bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-300'
                            : 'bg-larder-100 text-larder-600 dark:bg-larder-800 dark:text-larder-400'
                      }`}
                    >
                      {allDone ? '✓' : needed}
                    </span>
                  </button>
                )
              })}

              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setPickingTemplate(true)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-dashed border-larder-300 bg-larder-50/70 px-3 py-1 text-xs font-medium text-larder-700 hover:bg-larder-100 dark:border-larder-700 dark:bg-larder-900/60 dark:text-larder-300 dark:hover:bg-larder-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  <span>New list</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {showSearch ? (
            <div className="relative w-full lg:w-64 xl:w-72" data-tour="find">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-larder-400"
                aria-hidden
              />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setQuery('')
                }}
                placeholder={activeSublist ? `Search ${activeSublist.name}…` : 'Search, or try “dairy” or “veg”'}
                aria-label="Search the list"
                className="field search-field py-2 pl-9 pr-10 text-sm"
              />
              {query.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-larder-400 hover:text-larder-700 dark:hover:text-larder-200"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {showSearch ? (
          <div
            role="group"
            aria-label="Quick filters"
            className="scroll-x-pills -mx-1 flex items-center gap-1.5 px-1 py-0.5"
          >
            {QUICK_VIEWS.filter((v) =>
              v.id === 'all' || view === v.id
                ? true
                : v.id === 'groceries' || v.id === 'shopping'
                  ? viewCounts.groceries > 0 && viewCounts.shopping > 0
                  : viewCounts[v.id] > 0,
            ).map((v) => {
              const selected = view === v.id
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setView(selected && v.id !== 'all' ? 'all' : v.id)}
                  className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-larder-200 text-larder-900 dark:bg-larder-700 dark:text-larder-50'
                      : 'text-larder-600 hover:bg-larder-100 dark:text-larder-400 dark:hover:bg-larder-800'
                  }`}
                >
                  {v.label}
                  <span className="text-[11px] opacity-70">{viewCounts[v.id]}</span>
                </button>
              )
            })}
            {[...detailViews.people.map((v) => ({ ...v, icon: '🎁' })), ...detailViews.stores.map((v) => ({ ...v, icon: '🏪' }))].map((v) => {
              const selected = view === v.id
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setView(selected ? 'all' : v.id)}
                  className={`inline-flex min-h-[32px] max-w-[12rem] shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-larder-200 text-larder-900 dark:bg-larder-700 dark:text-larder-50'
                      : 'text-larder-600 hover:bg-larder-100 dark:text-larder-400 dark:hover:bg-larder-800'
                  }`}
                >
                  <span aria-hidden>{v.icon}</span>
                  <span className="truncate">{v.icon === '🎁' ? `For ${v.label}` : v.label}</span>
                  <span className="text-[11px] opacity-70">{v.count}</span>
                </button>
              )
            })}
            {filtering ? (
              <span className="ml-auto shrink-0 pl-2 text-[11px] text-larder-500" aria-live="polite">
                Showing {items.length} of {scopedItems.length}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* ── Progress banner (main list) ────────────────────────────────── */}
        {!activeSublist && !filtering && scopedItems.length > 0 ? (
          <ProgressHero
            total={scopedItems.length}
            done={checkedInScope.length}
            spend={spend.priced > 0 ? `About ${formatMoney(spend.total, currency, true)} all up` : undefined}
          />
        ) : null}
        {sublists.length > 0 ? (
          <Tip id="tiles">
            Tap <b>the grid</b> at the top left to see all your lists as tiles.
          </Tip>
        ) : null}
        {!activeSublist && !filtering && canCheck && scopedItems.length > 0 ? (
          <Tip id="swipe">
            <b>Swipe a row right</b> to tick it off, <b>left</b> to delete. Press and hold for details.
          </Tip>
        ) : null}
        {activeSublist ? (
          <Tip id="dish">
            Anything you add here also lands on the main list, in the right aisle. Need it all
            again? Tap <b>Shop again</b> to put it back.
          </Tip>
        ) : null}

        {/* ── Active sub-list context card ───────────────────────────────── */}
        {activeSublist ? (
          <div className="hero flex flex-wrap items-center justify-between gap-3 p-4">
            <ProgressRing total={scopedItems.length} done={checkedInScope.length} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span aria-hidden className="text-xl">
                  {activeSublist.emoji ?? DEFAULT_SUBLIST_EMOJI}
                </span>
                <h2 className="truncate text-lg font-bold tracking-tight text-white">
                  {activeSublist.name}
                </h2>
                {activeSublist.private_to ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white">
                    <Lock className="h-3 w-3" aria-hidden />
                    Only you
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-sm text-white/80">
                {scopedItems.length === 0
                  ? `Nothing on it yet. Add below or pick from your main list.`
                  : outstanding === 0
                    ? `All ${scopedItems.length} ${scopedItems.length === 1 ? 'item' : 'items'} in the basket!`
                    : `${outstanding} of ${scopedItems.length} still needed`}
                {activeSublist.note ? ` · ${activeSublist.note}` : ''}
              </p>
              {activeSublist.budget != null || spend.priced > 0 ? (
                <BudgetLine
                  total={spend.total}
                  inBasket={spend.inBasket}
                  budget={activeSublist.budget ?? null}
                  currency={currency}
                />
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1">
              {canCheck && checkedInScope.length > 0 ? (
                <button
                  type="button"
                  onClick={() => uncheckAllInSublist(activeSublist)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium bg-white/15 text-white hover:bg-white/25"
                  title="Untick everything to shop this list again"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  <span>Shop again</span>
                </button>
              ) : null}
              {canEdit ? (
                <button
                  type="button"
                  onClick={() =>
                    setSublistModal({ open: true, sublist: activeSublist, seedItem: null })
                  }
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium bg-white/15 text-white hover:bg-white/25"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  <span>Edit</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveSublistId(null)}
                aria-label="Back to everything"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/80 hover:bg-white/15"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    ) : null

  const staplesButton = (
    <button
      type="button"
      onClick={() => setShowStaples(true)}
      aria-label="Buy again from purchase history"
      title="Buy again"
      className="btn-secondary shrink-0 gap-1.5 px-2.5 text-xs font-medium sm:px-3"
      style={{ minHeight: 46 }}
    >
      <History className="h-4 w-4 shrink-0 text-larder-600 dark:text-larder-400" aria-hidden />
      <span className="hidden min-[420px]:inline">Buy again</span>
      {staples.length > 0 ? (
        <span className="hidden text-larder-400 sm:inline">· {staples.length}</span>
      ) : null}
    </button>
  )

  const footer = canAdd ? (
    <AddItemBar
      onAdd={onAdd}
      disabled={!listId}
      activeSublist={activeSublist}
      rules={rules}
      leadingAction={staplesButton}
    />
  ) : (
    <p className="flex items-center justify-center gap-2 py-2.5 text-xs text-larder-600 dark:text-larder-400">
      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>You have view-only access to this list.</span>
    </p>
  )

  // One gate for the whole screen. Members resolve alongside items, so
  // attribution is present on first paint instead of popping in a beat later
  // and reflowing every row.
  const stillLoading =
    householdsQuery.isPending || listQuery.isPending || itemsQuery.isPending || membersQuery.isPending

  if (stillLoading) {
    return (
      <AppShell header={header} footer={footer} wide>
        <ListSkeleton />
      </AppShell>
    )
  }

  if (itemsQuery.isError) {
    return (
      <AppShell header={header} footer={footer} wide>
        <ErrorState
          title="Couldn't load the list"
          message={itemsQuery.error instanceof Error ? itemsQuery.error.message : 'Something went wrong.'}
          onRetry={() => void itemsQuery.refetch()}
        />
      </AppShell>
    )
  }

  const clearButton =
    canEdit && checkedInScope.length > 0 ? (
      <button
        type="button"
        onClick={() => setConfirmClear(true)}
        className="tap gap-1.5 rounded-xl px-2 text-xs font-medium text-larder-600 hover:text-red-600 dark:text-larder-400 dark:hover:text-red-400"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
        <span>
          Clear checked{activeSublist ? ` (${checkedInScope.length})` : ''}
        </span>
      </button>
    ) : null

  // Helper: sub-list badges to display on a row. When narrowed to a specific
  // sub-list, hide that sub-list's own badge so every row isn't repeating the
  // heading, while still showing any *other* dish that shares the ingredient.
  function badgesFor(itemId: string): readonly Sublist[] {
    const all = sublistsByItem.get(itemId)
    if (!all || all.length === 0) return []
    if (!activeSublist) return all
    return all.filter((s) => s.id !== activeSublist.id)
  }

  const multiColumnAisles = groups.length > 1

  return (
    <AppShell header={header} footer={footer} wide>
      {/* Announced on change, so a screen-reader user hears the list shrink as
          they shop without having to re-read the whole thing. */}
      <p className="sr-only" aria-live="polite">
        {outstanding === 0
          ? 'Nothing left to get.'
          : `${outstanding} ${outstanding === 1 ? 'item' : 'items'} still to get.`}
      </p>

      {toolbar}

      {scopedItems.length > 0 && items.length === 0 ? (
        <div className="py-12 text-center text-sm text-larder-600 dark:text-larder-400">
          <p>{query.trim() ? <>Nothing matches “{query.trim()}”.</> : 'Nothing here right now.'}</p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setView('all')
            }}
            className="btn-ghost mt-2 text-sm"
          >
            Show everything
          </button>
        </div>
      ) : items.length === 0 ? (
        activeSublist ? (
          <SublistEmptyState
            sublist={activeSublist}
            canEdit={canEdit}
            hasMainItems={allItems.length > 0}
            onPickExisting={() =>
              setSublistModal({ open: true, sublist: activeSublist, seedItem: null })
            }
          />
        ) : (
          <EmptyState
            canEdit={canEdit}
            suggestions={staples.slice(0, 8).map((st) => st.name)}
            onQuickAdd={canAdd ? onAdd : undefined}
            onCreateSublist={() =>
              setPickingTemplate(true)
            }
          />
        )
      ) : (
        <div className="space-y-4 py-3 pb-8 sm:py-4">
          {preferences.groupByCategory ? (
            <div
              className={
                multiColumnAisles
                  ? 'space-y-4 lg:columns-2 lg:gap-5 lg:space-y-0 2xl:columns-3'
                  : 'space-y-4'
              }
            >
              {groups.map(([category, categoryItems], index) => {
                const isCollapsed = collapsed.has(category)
                // Groceries come first; a quiet divider marks where the rest of
                // the shopping (electronics, clothes, gifts…) begins.
                const startsShopping =
                  index > 0 &&
                  !isGrocery(toCategory(category)) &&
                  isGrocery(toCategory(groups[index - 1][0]))
                return (
                  <Fragment key={category}>
                  {startsShopping ? (
                    <div className="flex items-center gap-3 px-1 pt-2 lg:mb-4 lg:[column-span:all]" role="separator">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-larder-500">Other shopping</span>
                      <span className="h-px flex-1 bg-larder-200 dark:bg-larder-800" />
                    </div>
                  ) : null}
                  <section
                    aria-labelledby={`cat-${category}`}
                    className={multiColumnAisles ? 'lg:mb-4 lg:break-inside-avoid' : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCollapsed(category)}
                      aria-expanded={!isCollapsed}
                      aria-controls={`cat-panel-${category}`}
                      className="tap flex w-full items-center justify-between rounded-xl px-1 text-left"
                    >
                      <span
                        id={`cat-${category}`}
                        className="flex min-w-0 items-center gap-2.5 text-[0.95rem] font-bold tracking-tight text-larder-950 dark:text-larder-50"
                      >
                        {preferences.showEmoji ? (
                          <span
                            aria-hidden
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-larder-100 text-[15px] dark:bg-larder-800"
                          >
                            {CATEGORY_EMOJI[category]}
                          </span>
                        ) : null}
                        <span className="truncate">{category}</span>
                        <span className="sr-only">, {CATEGORY_DESCRIPTION[category]},</span>
                        <span className="font-normal text-larder-500">{categoryItems.length}</span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-larder-500 transition-transform ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                        aria-hidden
                      />
                    </button>

                    <div className="collapsible mt-1.5" data-collapsed={isCollapsed}>
                      <div>
                        <ul
                          ref={animateList}
                          id={`cat-panel-${category}`}
                          aria-label={category}
                          className="card divide-y divide-larder-100 overflow-hidden dark:divide-larder-800"
                        >
                          {categoryItems.map((item) => (
                            <ItemRow
                              key={item.id}
                              currency={currency}
                              item={item}
                              sublists={badgesFor(item.id)}
                              memberFor={memberFor}
                              canCheck={canCheck}
                              canEdit={canEdit}
                              onToggle={onToggle}
                              onEdit={setEditing}
                              onDelete={onDelete}
                              onSelectSublist={setActiveSublistId}
                            />
                          ))}
                        </ul>
                      </div>
                    </div>
                  </section>
                  </Fragment>
                )
              })}
            </div>
          ) : (
            <section aria-label="Shopping list">
              {clearButton ? <div className="mb-1.5 flex justify-end px-1">{clearButton}</div> : null}
              <ul ref={animateList} className="card divide-y divide-larder-100 overflow-hidden dark:divide-larder-800">
                {flat.map((item) => (
                  <ItemRow
                    key={item.id}
                    currency={currency}
                    item={item}
                    sublists={badgesFor(item.id)}
                    memberFor={memberFor}
                    canCheck={canCheck}
                    canEdit={canEdit}
                    onToggle={onToggle}
                    onEdit={setEditing}
                    onDelete={onDelete}
                    onSelectSublist={setActiveSublistId}
                  />
                ))}
              </ul>
            </section>
          )}

          {preferences.groupByCategory && checkedItems.length > 0 ? (
            <section aria-labelledby="checked-heading" className="pt-2">
              <div className="flex flex-wrap items-center gap-2 px-1">
                <button
                  type="button"
                  onClick={() => setShowChecked((v) => !v)}
                  aria-expanded={showChecked}
                  aria-controls="checked-panel"
                  className="tap flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left text-sm font-semibold text-larder-600 dark:text-larder-400"
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${showChecked ? '' : '-rotate-90'}`}
                    aria-hidden
                  />
                  <span id="checked-heading" className="truncate">
                    In the basket
                  </span>
                  <span className="font-normal text-larder-500">{checkedItems.length}</span>
                </button>
                {clearButton}
              </div>

              <div className="collapsible mt-1.5" data-collapsed={!showChecked}>
                <div>
                  <ul
                    ref={animateList}
                    id="checked-panel"
                    aria-label="Checked off"
                    className="card divide-y divide-larder-100 overflow-hidden opacity-75 dark:divide-larder-800"
                  >
                    {checkedItems.map((item) => (
                      <ItemRow
                        key={item.id}
                        currency={currency}
                        item={item}
                        sublists={badgesFor(item.id)}
                        memberFor={memberFor}
                        canCheck={canCheck}
                        canEdit={canEdit}
                        onToggle={onToggle}
                        onEdit={setEditing}
                        onDelete={onDelete}
                        onSelectSublist={setActiveSublistId}
                      />
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      )}

      <StaplesSheet
        open={showStaples}
        staples={staples}
        onList={onListNames}
        busy={addItem.isPending}
        onClose={() => setShowStaples(false)}
        onAdd={(staple) =>
          addSinglePhrase(
            staple.quantity ? `${staple.quantity} ${staple.name}` : staple.name,
            activeSublist,
            true,
          )
        }
        onForget={(nameKey) =>
          forgetStaple.mutate(nameKey, {
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        }
      />

      <ItemEditSheet
        item={editing ? (allItems.find((i) => i.id === editing.id) ?? editing) : null}
        currency={currency}
        people={peopleSuggestions}
        stores={storeSuggestions}
        sublists={sublists}
        itemSublistIds={
          editing
            ? new Set((sublistsByItem.get(editing.id) ?? []).map((s) => s.id))
            : undefined
        }
        onSave={onSaveEdits}
        onDelete={onDelete}
        onNewSublist={
          canEdit
            ? (forItem) => setSublistModal({ open: true, sublist: null, seedItem: forItem })
            : undefined
        }
        onClose={() => setEditing(null)}
      />

      <SublistSheet
        open={sublistModal.open}
        sublist={sublistModal.open ? sublistModal.sublist : null}
        template={sublistModal.open ? (sublistModal.template ?? null) : null}
        currency={currency}
        allItems={allItems}
        linkedItemIds={
          sublistModal.open
            ? sublistModal.sublist
              ? (itemIdsBySublist.get(sublistModal.sublist.id) ?? new Set())
              : sublistModal.seedItem
                ? new Set([sublistModal.seedItem.id])
                : new Set()
            : new Set()
        }
        onSave={onSaveSublistSheet}
        onDelete={canEdit ? onDeleteSublist : undefined}
        onShare={
          canEdit
            ? (sub) =>
                shareSublist.mutate(sub, {
                  onSuccess: () => showToast({ message: `Shared ${sub.name} with the household.` }),
                  onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
                })
            : undefined
        }
        onClose={() => {
          const backToTiles = sublistModal.open && sublistModal.fromTiles && !savedSublist.current
          savedSublist.current = false
          setSublistModal({ open: false })
          if (backToTiles && householdId) navigate(`/h/${householdId}/lists`, { replace: true })
        }}
      />

      <TemplatePicker
        open={pickingTemplate}
        onClose={() => setPickingTemplate(false)}
        onPick={(template) => setSublistModal({ open: true, sublist: null, seedItem: null, template })}
      />
      <HouseholdSwitcher
        open={switchingHousehold}
        onClose={() => setSwitchingHousehold(false)}
        currentId={householdId}
      />

      <TourOffer
        open={offerDue && !offerClosed && !touring}
        isNewAccount={isNewAccount}
        onDecline={closeOffer}
        onStart={() => {
          closeOffer()
          setTouring(true)
        }}
      />
      <Tour
        open={touring && screenReady}
        onClose={() => {
          if (user) markTourOffered(user.id)
          setTouring(false)
        }}
      />

      <ConfirmDialog
        open={confirmClear}
        title={
          activeSublist
            ? `Clear ${checkedInScope.length} checked ${
                checkedInScope.length === 1 ? 'item' : 'items'
              } from ${activeSublist.name}?`
            : `Clear ${checkedInScope.length} checked ${
                checkedInScope.length === 1 ? 'item' : 'items'
              }?`
        }
        body="They'll be removed from the main list too. You can undo straight after."
        confirmLabel="Clear"
        tone="danger"
        busy={clearChecked.isPending}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          const cleared = checkedInScope
          const clearedIds = new Set(cleared.map((i) => i.id))
          const savedLinks = sublistLinks.filter((l) => clearedIds.has(l.item_id))

          clearChecked.mutate(cleared, {
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
          showToast({
            message: `Cleared ${cleared.length} ${cleared.length === 1 ? 'item' : 'items'}.`,
            action: {
              label: 'Undo',
              onAct: () => {
                restoreItems.mutate(cleared, {
                  onSuccess: () => {
                    if (savedLinks.length > 0) restoreSublistLinks.mutate(savedLinks)
                  },
                  onError: (error) =>
                    showToast({ message: (error as Error).message, tone: 'error' }),
                })
              },
            },
          })
        }}
      />
    </AppShell>
  )
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */

function arrangeItems(
  items: readonly Item[],
  groupByCategory: boolean,
  collapseChecked: boolean,
): {
  groups: Array<[Category, Item[]]>
  checkedItems: Item[]
  flat: Item[]
} {
  const byCategory = new Map<Category, Item[]>()
  const checkedItems: Item[] = []

  for (const item of items) {
    // Checked items only move to their own section when the user wants them to;
    // otherwise they stay in place, ticked.
    if (item.checked && collapseChecked) {
      checkedItems.push(item)
      continue
    }
    // `category` is free text in the database and may be null or something we
    // no longer recognise — narrow it rather than indexing blindly.
    const category = toCategory(item.category)
    const bucket = byCategory.get(category)
    if (bucket) bucket.push(item)
    else byCategory.set(category, [item])
  }

  const groups = groupByCategory
    ? [...byCategory.entries()].sort((a, b) => CATEGORY_ORDER[a[0]] - CATEGORY_ORDER[b[0]])
    : []

  checkedItems.sort(
    (a, b) => Date.parse(b.checked_at ?? b.updated_at) - Date.parse(a.checked_at ?? a.updated_at),
  )

  const flat = collapseChecked ? items.filter((i) => !i.checked) : [...items]

  return { groups, checkedItems, flat }
}

const STARTER_ITEMS = ['Milk', 'Eggs', 'Bread', 'Bananas', 'Butter', 'Coffee', 'Tomatoes', 'Cheese']

export function EmptyState({
  canEdit,
  onCreateSublist,
  suggestions,
  onQuickAdd,
}: {
  canEdit: boolean
  onCreateSublist: () => void
  suggestions: string[]
  onQuickAdd?: (name: string) => void
}) {
  const chips = suggestions.length >= 3 ? suggestions : STARTER_ITEMS
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center sm:py-16">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-larder-100 sm:mb-4 sm:h-16 sm:w-16 dark:bg-larder-900">
        <ShoppingBasket className="h-7 w-7 text-larder-500 sm:h-8 sm:w-8" aria-hidden />
      </div>
      <h2 className="text-base font-semibold text-larder-950 dark:text-larder-50">
        Empty larder, clean slate
      </h2>
      <p className="mt-1.5 max-w-xs text-sm text-larder-600 dark:text-larder-400">
        Add the first thing below. Type it however you'd say it — "2 loaves of bread" sorts itself
        out.
      </p>
      {onQuickAdd ? (
        <div className="mt-5 w-full max-w-sm">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-larder-500">
            {chips === suggestions ? 'You often buy' : 'Quick add'}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {chips.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onQuickAdd(name)}
                className="pressable inline-flex min-h-[38px] items-center gap-1 rounded-full border border-larder-200 bg-white px-3.5 text-sm font-medium text-larder-800 shadow-sm dark:border-larder-800 dark:bg-larder-900 dark:text-larder-100"
              >
                <Plus className="h-3.5 w-3.5 text-larder-500" aria-hidden />
                {name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {canEdit ? (
        <button
          type="button"
          onClick={onCreateSublist}
          className="btn-secondary mt-5 gap-2 text-xs"
        >
          <LayoutGrid className="h-4 w-4 text-larder-600 dark:text-larder-400" aria-hidden />
          Start a list: recipe, Christmas, school…
        </button>
      ) : null}
    </div>
  )
}

function SublistEmptyState({
  sublist,
  canEdit,
  hasMainItems,
  onPickExisting,
}: {
  sublist: Sublist
  canEdit: boolean
  hasMainItems: boolean
  onPickExisting: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center sm:py-14">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-larder-100 text-2xl dark:bg-larder-900">
        <span aria-hidden>{sublist.emoji ?? DEFAULT_SUBLIST_EMOJI}</span>
      </div>
      <h2 className="text-base font-semibold text-larder-950 dark:text-larder-50">
        Nothing in {sublist.name} yet
      </h2>
      <p className="mt-1.5 max-w-xs text-sm text-larder-600 dark:text-larder-400">
        Add things below. They'll show here and in the right aisle on your main list.
      </p>
      {canEdit && hasMainItems ? (
        <button
          type="button"
          onClick={onPickExisting}
          className="btn-secondary mt-4 gap-2 text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Include items from main list
        </button>
      ) : null}
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 py-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0" role="status" aria-live="polite">
      <span className="sr-only">Loading your list</span>
      {[0, 1].map((section) => (
        <div key={section} aria-hidden>
          <div className="skeleton mb-2 h-4 w-24" />
          <div className="card divide-y divide-larder-100 overflow-hidden dark:divide-larder-800">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3 px-3 py-3">
                <div className="skeleton h-6 w-6 rounded-full" />
                <div className="skeleton h-4 flex-1" style={{ maxWidth: `${70 - row * 12}%` }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * The list's banner, in the Siri guide's style: how much is left to get, with
 * a ring that fills as things go in the basket.
 */
export function ProgressHero({ total, done, spend }: { total: number; done: number; spend?: string }) {
  const left = total - done
  return (
    <section className="hero flex items-center gap-4 p-4 min-[380px]:p-5" aria-live="polite">
      <ProgressRing total={total} done={done} />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-white/70">Shopping list</p>
        <h2 className="text-xl font-bold leading-tight tracking-tight">
          {left === 0 ? 'All in the basket!' : `${left} to get`}
        </h2>
        <p className="text-sm text-white/80">
          {done === 0 ? 'Nothing in the basket yet' : `${done} of ${total} in the basket`}
          {spend ? ` · ${spend}` : ''}
        </p>
      </div>
    </section>
  )
}


/** "$120 of $500 budget" with a bar, or "$120 so far" when there's no budget. */
export function BudgetLine({
  total,
  inBasket,
  budget,
  currency,
}: {
  total: number
  inBasket: number
  budget: number | null
  currency: string
}) {
  const money = (n: number) => formatMoney(n, currency, true)
  if (budget == null) {
    return (
      <p className="mt-1 text-xs font-medium text-white/85">
        {money(total)} all up{inBasket > 0 ? ` · ${money(inBasket)} in the basket` : ''}
      </p>
    )
  }
  const over = total > budget
  const fraction = budget > 0 ? Math.min(1, total / budget) : 1
  return (
    <div className="mt-2 max-w-xs">
      <div className="flex items-baseline justify-between gap-2 text-xs font-medium text-white/90">
        <span>
          {money(total)} of {money(budget)}
        </span>
        <span className={over ? 'font-semibold text-amber-200' : 'text-white/75'}>
          {over ? `${money(total - budget)} over` : `${money(budget - total)} left`}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
        <div
          className={`h-full rounded-full ${over ? 'bg-amber-300' : 'bg-white'}`}
          style={{ width: `${fraction * 100}%`, transition: 'width 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </div>
    </div>
  )
}
