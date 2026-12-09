import { useState } from 'react'
import { Link } from '@/components/Link'
import { AppShell } from '@/components/AppShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { RoleSheet } from '@/components/RoleSheet'
import { StaplesSheet } from '@/components/StaplesSheet'
import { FullPageSpinner } from '@/components/ui'
import { NavGroup, NavRow, ScreenHero, SettingsSection } from '@/components/settings'
import { LayoutList, Mic } from 'lucide-react'
import { EmptyState, ProgressHero } from '@/routes/ListScreen'
import { Tip } from '@/components/Tip'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { ItemRow } from '@/components/ItemRow'
import { animateList } from '@/lib/listMotion'
import type { Item } from '@/types/database'

const now = new Date().toISOString()
const fake = (name: string, i: number) =>
  ({ id: 'i' + i, list_id: 'l', name, quantity: null, category: 'Produce', note: null, checked: false, checked_by: null,
     checked_at: null, created_by: null, source: null, created_at: now, updated_at: now, sort_order: i }) as unknown as Item

/** DEV-only harness for screen and sheet motion. Not routed in production. */
export default function DevMotion() {
  const [sheet, setSheet] = useState<'confirm' | 'role' | 'staples' | null>(null)
  const [skeleton, setSkeleton] = useState(false)
  const close = () => setSheet(null)
  const [items, setItems] = useState(() => ['Apples', 'Bananas', 'Carrots', 'Dates', 'Eggplant'].map(fake))
  const toggle = (item: Item) => setItems((all) => all.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))
  const row = (item: Item) => (
    <ItemRow key={item.id} item={item} memberFor={() => null} canCheck canEdit onToggle={toggle} onEdit={() => {}}
      onDelete={(it) => setItems((all) => all.filter((i) => i.id !== it.id))} />
  )
  if (skeleton) return <FullPageSpinner />
  return (
    <AppShell header={<h1 className="py-3 text-lg font-semibold">Motion harness</h1>}>
      <div className="space-y-6 py-4">
        <div className="flex gap-2"><ConnectionIndicator status="connected" /><ConnectionIndicator status="offline" /></div>
        <ProgressHero total={items.length} done={items.filter((i) => i.checked).length} />
        <Tip id="dev-demo">Swipe a row <b>right</b> to tick it off, <b>left</b> to delete.</Tip>
        <EmptyState canEdit suggestions={[]} onQuickAdd={() => {}} onCreateSublist={() => {}} />
        <ScreenHero eyebrow="Household" title="Mayerhofer Home" subtitle="3 members · you're an owner" />
        <NavGroup>
          <NavRow to="/dev/motion" icon={<LayoutList className="h-[18px] w-[18px]" />} tone="green" title="Aisles" subtitle="See what's in each aisle and correct it" />
          <NavRow to="/dev/motion" icon={<Mic className="h-[18px] w-[18px]" />} tone="purple" title="Siri & Shortcuts" subtitle="Add to the list by voice" />
        </NavGroup>
        <SettingsSection title="Invite code" description="Read it out or send it over."><div className="p-4">CXT7NJ</div></SettingsSection>
      </div>
      <div className="flex flex-col gap-2 py-4">
        <button className="btn-primary" onClick={() => setSheet('confirm')}>Confirm dialog</button>
        <button className="btn-primary" onClick={() => setSheet('role')}>Role sheet</button>
        <button className="btn-primary" onClick={() => setSheet('staples')}>Staples sheet</button>
        <button className="btn-secondary" onClick={() => setSkeleton(true)}>Skeleton</button>
        <Link className="btn-secondary" to="/siri-guide">Go deeper (Siri guide)</Link>
      </div>
      <ul ref={animateList} id="dev-open" className="card divide-y overflow-hidden">{items.filter((i) => !i.checked).map(row)}</ul>
      <ul ref={animateList} id="dev-done" className="card mt-3 divide-y overflow-hidden opacity-75">{items.filter((i) => i.checked).map(row)}</ul>
      <ConfirmDialog open={sheet === 'confirm'} title="Delete it?" body="This can't be undone." confirmLabel="Delete" tone="danger" onConfirm={close} onCancel={close} />
      <RoleSheet open={sheet === 'role'} personName="Sam" current="member" actorRole="owner" onSelect={close} onClose={close} />
      <StaplesSheet
        open={sheet === 'staples'}
        staples={['Milk', 'Bread', 'Eggs', 'Bananas', 'Coffee', 'Butter'].map((name, i) => ({ nameKey: name.toLowerCase(), name, category: null, quantity: null, timesBought: 6 - i, lastBoughtAt: new Date().toISOString() }))}
        onList={new Set()}
        onAdd={() => {}}
        onForget={() => {}}
        onClose={close}
      />
    </AppShell>
  )
}
