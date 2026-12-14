import { useState } from 'react'
import { Link } from '@/components/Link'
import { AppShell } from '@/components/AppShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { RoleSheet } from '@/components/RoleSheet'
import { StaplesSheet } from '@/components/StaplesSheet'
import { FullPageSpinner } from '@/components/ui'
import { NavGroup, NavRow, ScreenHero, SettingsSection, ToggleRow } from '@/components/settings'
import { LayoutList, Mic } from 'lucide-react'
import { BudgetLine, EmptyState, ProgressHero } from '@/routes/ListScreen'
import { Tip } from '@/components/Tip'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { ItemRow } from '@/components/ItemRow'
import { ResortSheet } from '@/components/Resort'
import { Tour, TourOffer } from '@/components/Tour'
import { ItemEditSheet } from '@/components/ItemEditSheet'
import { animateList } from '@/lib/listMotion'
import type { Item, Sublist } from '@/types/database'
import { AddTile, Tile, TileGrid, progressLabel } from '@/components/ListTiles'
import { TemplatePicker } from '@/components/TemplatePicker'
import { HouseholdTiles } from '@/components/HouseholdSwitcher'
import { SublistSheet } from '@/components/SublistSheet'
import { templateFor, toneFor, type ListTemplate } from '@/lib/listTemplates'
import type { HouseholdSummary } from '@/hooks/useHouseholds'

const LISTS = [
  { name: 'Taco night', emoji: '🌮', template: 'recipe', total: 6, done: 2 },
  { name: 'Christmas', emoji: '🎄', template: 'christmas', total: 14, done: 5 },
  { name: 'Back to school', emoji: '🎒', template: 'back-to-school', total: 9, done: 9 },
  { name: 'Mia’s 7th birthday party with a much longer name', emoji: '🎂', template: 'birthday', total: 0, done: 0 },
  { name: 'Office supplies', emoji: '🖇️', template: 'office', total: 4, done: 1 },
  { name: 'Secret Santa', emoji: '🎁', template: 'christmas', total: 3, done: 0, private: true },
]
const HOUSEHOLDS = [
  { id: 'a1b2c3', name: 'Mayerhofer Home', role: 'owner', memberCount: 4 },
  { id: 'z9y8x7', name: 'Beach house', role: 'member', memberCount: 2 },
  { id: 'q5w6e7', name: 'Office kitchen', role: 'viewer', memberCount: 11 },
] as unknown as HouseholdSummary[]

const now = new Date().toISOString()
const DEV_PHOTO = 'dev:data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fde68a"/><rect x="120" y="110" width="160" height="130" rx="10" fill="#ef4444"/><rect x="110" y="90" width="180" height="40" rx="8" fill="#dc2626"/><rect x="190" y="90" width="20" height="150" fill="#facc15"/></svg>',
)
const fake = (name: string, i: number) =>
  ({ id: 'i' + i, list_id: 'l', name, quantity: null, category: 'Produce', note: null, checked: false, checked_by: null,
     checked_at: null, created_by: null, source: null, created_at: now, updated_at: now, sort_order: i }) as unknown as Item

/** DEV-only harness for screen and sheet motion. Not routed in production. */
const RESORT_ITEMS: Item[] = [
  ['Phone charger', 'Other'], ['Lipstick', 'Health'], ['Bananas', null], ['Tortilla chips', 'Pantry'],
  ['Wrapping paper', 'Household'], ['Garden hose', 'Hardware'], ['Milk', 'Dairy'],
].map(([name, category], i) => ({ ...fake(name as string, i), category: category as string | null }))
const RESORT_RULES = [
  { keyword: 'tortilla chips', category: 'Pantry', updatedAt: '' },
  { keyword: 'milk', category: 'Dairy', updatedAt: '' },
]

export default function DevMotion() {
  const [sheet, setSheet] = useState<'confirm' | 'role' | 'staples' | 'templates' | 'resort' | 'tour' | 'offer' | null>(() => (new URLSearchParams(location.search).has('tour') ? 'tour' : null))
  const [template, setTemplate] = useState<ListTemplate | null>(null)
  const [skeleton, setSkeleton] = useState(false)
  const [devSwitch, setDevSwitch] = useState(true)
  const close = () => setSheet(null)
  const [items, setItems] = useState(() => ['Apples', 'Bananas', 'Carrots', 'Dates', 'Eggplant'].map(fake).map((it, i) => i === 1 ? { ...it, photo_path: DEV_PHOTO, price: 12.5, store: 'Kmart', for_whom: 'Mia', link: 'https://www.kmart.com.au/product/kettle-123' } : i === 3 ? { ...it, price: 1299, store: 'JB Hi-Fi' } : i === 4 ? { ...it, name: 'Necklace for Mum', private_to: 'me' } : it))
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const toggle = (item: Item) => setItems((all) => all.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))
  const row = (item: Item) => (
    <ItemRow key={item.id} item={item} currency="AUD" memberFor={() => null} canCheck canEdit onToggle={toggle} onEdit={(it) => setEditingItem(it)}
      onDelete={(it) => setItems((all) => all.filter((i) => i.id !== it.id))} />
  )
  if (skeleton) return <FullPageSpinner />
  return (
    <AppShell header={<h1 className="py-3 text-lg font-semibold">Motion harness</h1>}>
      <div className="space-y-6 py-4">
        <div className="flex gap-2"><ConnectionIndicator status="connected" /><ConnectionIndicator status="offline" /></div>
        <div className="flex items-center gap-2">
          <button type="button" data-tour="tiles" className="btn-secondary">Tiles</button>
          <button type="button" data-tour="household" className="btn-secondary flex-1">Home ▾</button>
          <button type="button" data-tour="account" className="btn-secondary">Me</button>
        </div>
        <div className="card"><ToggleRow label="Dev switch" description="Checks the switch styling." checked={devSwitch} onChange={setDevSwitch} /></div>
        <div id="dev-tiles">
          <TileGrid label="Your lists">
            <Tile wide tone="tile-accent" emoji="🛒" title="Everything" meta={`${progressLabel(33, 17)} · every list in one shop`} progress={{ total: 33, done: 17 }} onClick={() => {}} />
            {LISTS.map((l) => (
              <Tile key={l.name} tone={toneFor(l.template)} emoji={l.emoji ?? templateFor(l.template)?.emoji ?? '📝'} title={l.name}
                meta={`${'private' in l ? '🔒 Only you · ' : ''}${progressLabel(l.total, l.done)}`} progress={{ total: l.total, done: l.done }} onClick={() => {}} />
            ))}
            <AddTile label="New list" onClick={() => setSheet('templates')} />
          </TileGrid>
        </div>
        <div id="dev-budget" className="hero space-y-3 p-4">
          <BudgetLine total={86.5} inBasket={20} budget={null} currency="AUD" />
          <BudgetLine total={340} inBasket={120} budget={500} currency="AUD" />
          <BudgetLine total={500} inBasket={500} budget={500} currency="AUD" />
          <BudgetLine total={612.4} inBasket={300} budget={500} currency="AUD" />
        </div>
        <div id="dev-households"><HouseholdTiles households={HOUSEHOLDS} currentId="a1b2c3" /></div>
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
        <button className="btn-primary" onClick={() => setSheet('templates')}>Template picker</button>
        <button className="btn-primary" onClick={() => setSheet('confirm')}>Confirm dialog</button>
        <button className="btn-primary" onClick={() => setSheet('role')}>Role sheet</button>
        <button className="btn-primary" onClick={() => setSheet('staples')}>Staples sheet</button>
        <button className="btn-secondary" onClick={() => setSkeleton(true)}>Skeleton</button>
        <button className="btn-primary" onClick={() => setSheet('resort')}>Re-sort sheet</button>
        <button className="btn-primary" onClick={() => setSheet('tour')}>Tour</button>
        <button className="btn-primary" onClick={() => setSheet('offer')}>Tour offer</button>
        <Link className="btn-secondary" to="/siri-guide">Go deeper (Siri guide)</Link>
      </div>
      <ul ref={animateList} id="dev-open" className="card divide-y overflow-hidden">{items.filter((i) => !i.checked).map(row)}</ul>
      <ul ref={animateList} id="dev-done" className="card mt-3 divide-y overflow-hidden opacity-75">{items.filter((i) => i.checked).map(row)}</ul>
      <ConfirmDialog open={sheet === 'confirm'} title="Delete it?" body="This can't be undone." confirmLabel="Delete" tone="danger" onConfirm={close} onCancel={close} />
      <TemplatePicker open={sheet === 'templates'} onClose={close} onPick={(t) => setTemplate(t)} />
      <SublistSheet open={template !== null} sublist={null as Sublist | null} template={template} allItems={items}
        linkedItemIds={new Set()} onSave={() => {}} onClose={() => setTemplate(null)} />
      <ItemEditSheet item={editingItem} currency="AUD" people={["Mia", "Dad"]} stores={["Kmart", "JB Hi-Fi"]}
        onSave={(it, edits) => setItems((all) => all.map((i) => (i.id === it.id ? { ...i, ...edits } : i)))} onDelete={() => {}} onClose={() => setEditingItem(null)} />
      <ResortSheet open={sheet === 'resort'} onClose={close} householdId="dev" listId="dev" items={RESORT_ITEMS} rules={RESORT_RULES} />
      <Tour open={sheet === 'tour'} onClose={close} />
      <TourOffer open={sheet === 'offer'} isNewAccount onStart={() => setSheet('tour')} onDecline={close} />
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
