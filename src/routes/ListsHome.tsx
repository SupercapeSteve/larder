import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ChevronDown, Settings, ShoppingBasket } from 'lucide-react'
import { Link, useTransitionNavigate } from '@/components/Link'
import { AppShell } from '@/components/AppShell'
import { Avatar } from '@/components/Avatar'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { ErrorState } from '@/components/ErrorState'
import { HouseholdSwitcher } from '@/components/HouseholdSwitcher'
import { AddTile, Tile, TileGrid, progressLabel } from '@/components/ListTiles'
import { TemplatePicker } from '@/components/TemplatePicker'
import { FullPageSpinner } from '@/components/ui'
import { useAuth, useProfile } from '@/hooks/useAuth'
import { useDefaultList, useHouseholds, useMembers } from '@/hooks/useHouseholds'
import { useItems } from '@/hooks/useItems'
import { useRealtimeItems } from '@/hooks/useRealtimeItems'
import { useSublistLinks, useSublists } from '@/hooks/useSublists'
import { can } from '@/lib/permissions'
import { listPath } from '@/lib/lastList'
import { templateFor, toneFor } from '@/lib/listTemplates'
import { DEFAULT_SUBLIST_EMOJI } from '@/lib/sublists'
import { LAST_HOUSEHOLD_KEY, writeLocal } from '@/lib/storage'

/**
 * Every list in a household as tiles: "Everything" across the top, then each
 * list two to a row, then a tile to start a new one.
 */
export default function ListsHome() {
  const { householdId } = useParams<{ householdId: string }>()
  const navigate = useTransitionNavigate()
  const { user } = useAuth()
  const { data: myProfile } = useProfile()

  const householdsQuery = useHouseholds()
  const household = householdsQuery.data?.find((h) => h.id === householdId)
  const listQuery = useDefaultList(householdId)
  const list = listQuery.list
  const items = useItems(list?.id).data ?? []
  const sublistsQuery = useSublists(list?.id)
  const links = useSublistLinks(list?.id).data ?? []
  const { status: connection } = useRealtimeItems(list?.id)
  const members = useMembers(householdId).data

  const [pickingTemplate, setPickingTemplate] = useState(false)
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    if (household) writeLocal(LAST_HOUSEHOLD_KEY, household.id)
  }, [household])

  const tiles = useMemo(() => {
    const checkedById = new Map(items.map((i) => [i.id, i.checked]))
    const counts = new Map<string, { total: number; done: number }>()
    for (const link of links) {
      const checked = checkedById.get(link.item_id)
      if (checked === undefined) continue
      const c = counts.get(link.sublist_id) ?? { total: 0, done: 0 }
      c.total++
      if (checked) c.done++
      counts.set(link.sublist_id, c)
    }
    return (sublistsQuery.data ?? []).map((sub) => ({ sub, progress: counts.get(sub.id) ?? { total: 0, done: 0 } }))
  }, [items, links, sublistsQuery.data])

  if (householdsQuery.isError) {
    return (
      <ErrorState
        title="Couldn't load your household"
        message={householdsQuery.error instanceof Error ? householdsQuery.error.message : 'Something went wrong.'}
        onRetry={() => void householdsQuery.refetch()}
      />
    )
  }
  if (householdsQuery.isPending || listQuery.isPending) return <FullPageSpinner label="Loading your lists" />
  if (!household || !householdId) {
    return <ErrorState title="Household not found" message="You're not a member of this household, or it no longer exists." />
  }

  const canEdit = can(household.role, 'editItems')
  const done = items.filter((i) => i.checked).length
  const me = members?.find((m) => m.isYou)
  const myName = myProfile?.display_name ?? (me && me.displayName !== 'Someone' ? me.displayName : null)

  const header = (
    <div className="shell-header-inner flex min-h-tap items-center gap-1.5 py-2.5 min-[380px]:gap-2 sm:py-3">
      <span className="icon-tile tile-accent shrink-0" aria-hidden>
        <ShoppingBasket className="h-[18px] w-[18px]" />
      </span>
      <div className="ml-1 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setSwitching(true)}
          className="-ml-1 flex max-w-full items-center gap-1 rounded-lg px-1 text-left hover:bg-larder-100 dark:hover:bg-larder-800/70"
          aria-label={`${household.name}. Switch household`}
        >
          <h1 className="truncate text-lg font-bold leading-tight tracking-tight min-[380px]:text-xl">{household.name}</h1>
          <ChevronDown className="h-4 w-4 shrink-0 text-larder-500" aria-hidden />
        </button>
        <ConnectionIndicator status={connection} />
      </div>
      <Link
        to={`/h/${householdId}/household`}
        className="tap shrink-0 rounded-xl text-larder-600 dark:text-larder-400"
        aria-label="Household settings"
      >
        <Settings className="h-5 w-5" aria-hidden />
      </Link>
      <Link
        to="/account"
        className="tap -mr-1.5 shrink-0 rounded-xl px-1.5 hover:bg-larder-100 dark:hover:bg-larder-800/70"
        aria-label={myName ? `Your settings (${myName})` : 'Your settings'}
      >
        <Avatar
          userId={user?.id ?? null}
          displayName={myName}
          emoji={myProfile?.avatar_emoji ?? me?.avatarEmoji ?? null}
          color={myProfile?.avatar_color ?? me?.avatarColor ?? null}
          imageUrl={myProfile?.avatar_url ?? me?.avatarUrl ?? null}
          size="sm"
        />
      </Link>
    </div>
  )

  return (
    <AppShell header={header} wide>
      <div className="space-y-5 py-4">
        <TileGrid label="Your lists">
          <Tile
            wide
            tone="tile-accent"
            emoji="🛒"
            title="Everything"
            meta={`${progressLabel(items.length, done)} · every list in one shop`}
            progress={{ total: items.length, done }}
            onClick={() => navigate(listPath(householdId, null))}
          />
          {tiles.map(({ sub, progress }) => (
            <Tile
              key={sub.id}
              tone={toneFor(sub.template)}
              emoji={sub.emoji ?? templateFor(sub.template)?.emoji ?? DEFAULT_SUBLIST_EMOJI}
              title={sub.name}
              meta={`${sub.private_to ? '🔒 Only you · ' : ''}${progressLabel(progress.total, progress.done)}`}
              progress={progress}
              onClick={() => navigate(listPath(householdId, sub.id))}
            />
          ))}
          {canEdit ? <AddTile label="New list" onClick={() => setPickingTemplate(true)} /> : null}
        </TileGrid>

        {tiles.length === 0 ? (
          <p className="px-1 text-sm text-larder-600 dark:text-larder-400">
            Make a list for anything: a recipe, Christmas, back to school, a party. Everything on
            it shows on your main list too, so one shop covers it all.
          </p>
        ) : null}
      </div>

      <TemplatePicker
        open={pickingTemplate}
        onClose={() => setPickingTemplate(false)}
        onPick={(template) => navigate(`/h/${householdId}?list=all&new=${template.id}`)}
      />
      <HouseholdSwitcher open={switching} onClose={() => setSwitching(false)} currentId={householdId} toTiles />
    </AppShell>
  )
}
