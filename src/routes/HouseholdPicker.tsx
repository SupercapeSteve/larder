import { ShoppingBasket } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { FullPageSpinner } from '@/components/ui'
import { ErrorState } from '@/components/ErrorState'
import { HouseholdTiles } from '@/components/HouseholdSwitcher'
import { useHouseholds } from '@/hooks/useHouseholds'

export default function HouseholdPicker() {
  const { data, isPending, isError, error, refetch } = useHouseholds()

  if (isPending) return <FullPageSpinner label="Loading households" />
  if (isError) {
    return (
      <ErrorState
        title="Couldn't load your households"
        message={error instanceof Error ? error.message : 'Something went wrong.'}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <AppShell
      wide
      header={
        <div className="flex min-h-tap items-center gap-2 py-3">
          <span className="icon-tile tile-accent shrink-0" aria-hidden>
            <ShoppingBasket className="h-[18px] w-[18px]" />
          </span>
          <h1 className="ml-1 text-lg font-bold tracking-tight">Your households</h1>
        </div>
      }
    >
      <div className="py-4">
        <HouseholdTiles households={data ?? []} />
      </div>
    </AppShell>
  )
}
