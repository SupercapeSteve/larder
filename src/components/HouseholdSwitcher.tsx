import { useTransitionNavigate } from '@/components/Link'
import { AddTile, Tile, TileGrid, TileSheet, useCloseTileSheet } from '@/components/ListTiles'
import { useHouseholds, type HouseholdSummary } from '@/hooks/useHouseholds'
import { usePreferences } from '@/hooks/usePreferences'
import { householdHome } from '@/lib/lastList'
import { LAST_HOUSEHOLD_KEY, writeLocal } from '@/lib/storage'

const TONES = ['tile-accent', 'tile-blue', 'tile-purple', 'tile-orange', 'tile-green', 'tile-pink', 'tile-slate', 'tile-red']
const HOMES = ['🏠', '🏡', '🏘️', '🏢', '🏕️', '🏖️', '🏰', '🛖']

/** A steady colour and icon per household, so each one is easy to spot. */
function lookFor(id: string): { tone: string; emoji: string } {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return { tone: TONES[hash % TONES.length], emoji: HOMES[(hash >>> 4) % HOMES.length] }
}

function metaFor(household: HouseholdSummary): string {
  const people = `${household.memberCount} ${household.memberCount === 1 ? 'person' : 'people'}`
  return household.role === 'owner' ? `${people} · owner` : people
}

/** Household tiles. Tapping one opens it the way the person likes to open. */
export function HouseholdTiles({
  households,
  currentId,
  onPicked,
  toTiles = false,
}: {
  households: readonly HouseholdSummary[]
  currentId?: string
  onPicked?: () => void
  /** Picked from the tiles screen: open the other household on its tiles too. */
  toTiles?: boolean
}) {
  const navigate = useTransitionNavigate()
  const { preferences } = usePreferences()
  return (
    <TileGrid label="Households">
      {households.map((household) => {
        const look = lookFor(household.id)
        return (
          <Tile
            key={household.id}
            tone={look.tone}
            emoji={look.emoji}
            title={household.name}
            meta={metaFor(household)}
            selected={household.id === currentId}
            onClick={() => {
              onPicked?.()
              if (household.id === currentId) return
              writeLocal(LAST_HOUSEHOLD_KEY, household.id)
              navigate(householdHome(household.id, toTiles || preferences.openOnLists))
            }}
          />
        )
      })}
      <AddTile
        label="Create or join"
        onClick={() => {
          onPicked?.()
          navigate('/setup')
        }}
      />
    </TileGrid>
  )
}

export function HouseholdSwitcher({
  open,
  onClose,
  currentId,
  toTiles = false,
}: {
  open: boolean
  onClose: () => void
  currentId: string | undefined
  toTiles?: boolean
}) {
  return (
    <TileSheet open={open} onClose={onClose} title="Households" subtitle="Switch to another household's lists.">
      <SwitcherBody currentId={currentId} toTiles={toTiles} />
    </TileSheet>
  )
}

function SwitcherBody({ currentId, toTiles }: { currentId: string | undefined; toTiles: boolean }) {
  const close = useCloseTileSheet()
  const households = useHouseholds().data ?? []
  return <HouseholdTiles households={households} currentId={currentId} onPicked={close} toTiles={toTiles} />
}
