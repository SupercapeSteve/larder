import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link } from '@/components/Link'
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  DoorOpen,
  LayoutList,
  Mic,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserMinus,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Avatar } from '@/components/Avatar'
import { ErrorBanner, FullPageSpinner, Spinner, TextField } from '@/components/ui'
import { ErrorState } from '@/components/ErrorState'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { SettingsSection, NavGroup, NavRow, ScreenHero } from '@/components/settings'
import { CURRENCIES, currencyOf } from '@/lib/money'
import { useToast } from '@/components/Toast'
import {
  useHouseholds,
  useLeaveHousehold,
  useMembers,
  useRegenerateJoinCode,
  useRemoveMember,
  useRenameHousehold,
  useSetHouseholdCurrency,
  useSetMemberRole,
  type MemberWithProfile,
} from '@/hooks/useHouseholds'
import { useRealtimeProfiles } from '@/hooks/useRealtimeProfiles'
import { RoleSheet } from '@/components/RoleSheet'
import { ResortSection } from '@/components/Resort'
import { can, canActOn, ROLE_LABEL, ROLE_SUMMARY, type Role } from '@/lib/permissions'
import { copyToClipboard } from '@/lib/clipboard'
import { LAST_HOUSEHOLD_KEY, removeLocal } from '@/lib/storage'

export default function HouseholdDetail() {
  const { householdId } = useParams<{ householdId: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const householdsQuery = useHouseholds()
  const membersQuery = useMembers(householdId)
  const removeMember = useRemoveMember(householdId ?? '')
  const setMemberRole = useSetMemberRole(householdId ?? '')
  const regenerateCode = useRegenerateJoinCode(householdId ?? '')
  const leaveHousehold = useLeaveHousehold()
  useRealtimeProfiles(householdId)

  const [copied, setCopied] = useState(false)
  const [pendingRemoval, setPendingRemoval] = useState<MemberWithProfile | null>(null)
  const [editingRole, setEditingRole] = useState<MemberWithProfile | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)

  if (householdsQuery.isPending || membersQuery.isPending) {
    return <FullPageSpinner label="Loading household" />
  }

  const household = householdsQuery.data?.find((h) => h.id === householdId)
  if (!household) {
    return (
      <ErrorState
        title="Household not found"
        message="You're not a member of this household, or it no longer exists."
        onRetry={() => navigate('/', { replace: true })}
      />
    )
  }

  const members = membersQuery.data ?? []
  const myRole = household.role
  const isOwner = myRole === 'owner'
  const canManage = can(myRole, 'removeMembers')

  async function onCopyCode() {
    if (!household) return
    const ok = await copyToClipboard(household.join_code)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      showToast({ message: 'Join code copied.' })
    } else {
      showToast({ message: 'Couldn’t copy — read it out instead.', tone: 'error' })
    }
  }

  function changeRole(member: MemberWithProfile, role: Role) {
    setMemberRole.mutate(
      { userId: member.userId, role },
      {
        onSuccess: () =>
          showToast({
            message: `${member.isYou ? 'You are' : `${member.displayName} is`} now ${
              role === 'admin' || role === 'owner' ? 'an' : 'a'
            } ${ROLE_LABEL[role].toLowerCase()}.`,
          }),
        onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
      },
    )
  }

  return (
    <AppShell
      header={
        <div className="flex min-h-tap items-center gap-1 py-3">
          <Link
            to={`/h/${household.id}`}
            className="tap -ml-2 rounded-xl text-larder-700 dark:text-larder-300"
            aria-label="Back to the list"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight">
            {household.name}
          </h1>
        </div>
      }
    >
      <div className="py-4">
        <ScreenHero
          eyebrow="Household"
          title={household.name}
          subtitle={`${members.length} ${members.length === 1 ? 'member' : 'members'} · you're ${myRole === 'admin' || myRole === 'owner' ? 'an' : 'a'} ${ROLE_LABEL[myRole].toLowerCase()}`}
        >
          <div className="flex items-center">
            {members.slice(0, 5).map((member, index) => (
              <span key={member.userId} className="rounded-full ring-2 ring-white/40" style={{ marginLeft: index ? -10 : 0 }}>
                <Avatar
                  userId={member.userId}
                  displayName={member.displayName}
                  emoji={member.avatarEmoji}
                  color={member.avatarColor}
                  imageUrl={member.avatarUrl}
                  size="sm"
                />
              </span>
            ))}
            {members.length > 5 ? <span className="ml-2 text-xs font-medium text-white/80">+{members.length - 5}</span> : null}
          </div>
        </ScreenHero>
      </div>
      <div className="space-y-6 pb-12 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-6">
          <NameSection
            householdId={household.id}
            name={household.name}
            canEdit={can(myRole, 'renameHousehold')}
          />

          <CurrencySection
            householdId={household.id}
            currency={household.currency ?? null}
            canEdit={can(myRole, 'renameHousehold')}
          />

          {can(myRole, 'resortItems') ? <ResortSection householdId={household.id} /> : null}

          {/* ── Join code ─────────────────────────────────────────────────── */}
          {can(myRole, 'seeCode') ? (
            <SettingsSection
              title="Invite code"
              description="Read it out or send it over. No ambiguous letters — there's no O, I, L, 0 or 1 in a Larder code."
            >
              <div className="px-4 py-4">
                <div className="flex flex-wrap items-center gap-2 min-[360px]:gap-3">
                  <output
                    className="min-w-[8.5rem] flex-1 rounded-xl bg-larder-100 py-3 text-center font-mono text-xl font-semibold tracking-[0.22em] text-larder-900 min-[360px]:text-2xl min-[360px]:tracking-[0.3em] dark:bg-larder-950 dark:text-larder-50"
                    aria-label={`Join code ${household.join_code.split('').join(' ')}`}
                  >
                    {household.join_code}
                  </output>
                  <button
                    type="button"
                    onClick={onCopyCode}
                    className="btn-secondary shrink-0 gap-2"
                    aria-label="Copy join code"
                  >
                    {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                {can(myRole, 'rotateCode') ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRegenerate(true)}
                    disabled={regenerateCode.isPending}
                    className="btn-ghost mt-3 w-full gap-2 text-sm"
                  >
                    {regenerateCode.isPending ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden />}
                    Generate a new code
                  </button>
                ) : null}
              </div>
            </SettingsSection>
          ) : null}

          <NavGroup>
            <NavRow
              to={`/h/${household.id}/aisles`}
              icon={<LayoutList className="h-[18px] w-[18px]" />}
              tone="green"
              title="Aisles"
              subtitle="See what's in each aisle and correct it"
            />
            <NavRow
              to={`/h/${household.id}/siri`}
              icon={<Mic className="h-[18px] w-[18px]" />}
              tone="purple"
              title="Siri & Shortcuts"
              subtitle="Add to the list by voice"
            />
          </NavGroup>
        </div>

        {/* ── Members ───────────────────────────────────────────────────── */}
        <div className="space-y-6">
          <SettingsSection
            title={`${members.length} ${members.length === 1 ? 'member' : 'members'}`}
            description={
              isOwner
                ? 'Tap the shield to change what somebody can do.'
                : `You're ${myRole === 'admin' ? 'an' : 'a'} ${ROLE_LABEL[myRole].toLowerCase()} here — ${ROLE_SUMMARY[myRole].toLowerCase()}.`
            }
          >
            {members.map((member) => (
              <div key={member.userId} className="flex items-center gap-3 px-4 py-3">
                <Avatar
                  userId={member.userId}
                  displayName={member.displayName}
                  emoji={member.avatarEmoji}
                  color={member.avatarColor}
                  imageUrl={member.avatarUrl}
                  size="md"
                />

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-larder-950 dark:text-larder-50">
                    {member.displayName}
                    {member.isYou ? <span className="text-larder-500"> (you)</span> : null}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-larder-600 dark:text-larder-400">
                    <span className="inline-flex items-center gap-1 font-medium">
                      {member.role === 'owner' ? <Crown className="h-3 w-3 shrink-0" aria-hidden /> : null}
                      {ROLE_LABEL[member.role]}
                    </span>
                    <span className="text-larder-400">· {ROLE_SUMMARY[member.role]}</span>
                  </span>
                </span>

                <div className="flex shrink-0 items-center gap-1">
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setEditingRole(member)}
                      className="tap rounded-xl text-larder-600 dark:text-larder-400"
                      aria-label={`Change ${member.displayName}'s role`}
                      title="Change role"
                    >
                      <ShieldCheck className="h-5 w-5" aria-hidden />
                    </button>
                  ) : null}

                  {canManage && !member.isYou && canActOn(myRole, member.role) ? (
                    <button
                      type="button"
                      onClick={() => setPendingRemoval(member)}
                      className="tap rounded-xl text-red-600 dark:text-red-400"
                      aria-label={`Remove ${member.displayName}`}
                    >
                      <UserMinus className="h-5 w-5" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </SettingsSection>

          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="btn-ghost w-full gap-2 text-red-600 dark:text-red-400"
          >
            <DoorOpen className="h-4 w-4" aria-hidden />
            Leave this household
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRegenerate}
        title="Generate a new invite code?"
        body="The current code stops working immediately. Anyone already in the household stays in — they just can't re-share the old code."
        confirmLabel="Generate"
        onCancel={() => setConfirmRegenerate(false)}
        onConfirm={() => {
          setConfirmRegenerate(false)
          regenerateCode.mutate(undefined, {
            onSuccess: (code) => showToast({ message: `New code: ${code}` }),
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        }}
      />

      <RoleSheet
        open={editingRole !== null}
        personName={editingRole?.isYou ? 'Your' : (editingRole?.displayName ?? '')}
        current={editingRole?.role ?? 'member'}
        actorRole={myRole}
        busy={setMemberRole.isPending}
        onClose={() => setEditingRole(null)}
        onSelect={(role) => {
          const target = editingRole
          setEditingRole(null)
          if (target && target.role !== role) changeRole(target, role)
        }}
      />

      <ConfirmDialog
        open={pendingRemoval !== null}
        title={`Remove ${pendingRemoval?.displayName ?? 'this member'}?`}
        body="They'll lose access to this list immediately, and any Siri tokens they made for it stop working. They can rejoin with the code."
        confirmLabel="Remove"
        tone="danger"
        busy={removeMember.isPending}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => {
          const target = pendingRemoval
          setPendingRemoval(null)
          if (!target) return
          removeMember.mutate(target.userId, {
            onSuccess: () => showToast({ message: `${target.displayName} removed.` }),
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        }}
      />

      <ConfirmDialog
        open={confirmLeave}
        title={`Leave ${household.name}?`}
        body={
          isOwner && members.length > 1
            ? "You're an owner. The longest-standing member becomes owner when you go."
            : members.length === 1
              ? 'You are the only member, so the household and its list will be deleted.'
              : "You'll need the code to get back in."
        }
        confirmLabel="Leave"
        tone="danger"
        busy={leaveHousehold.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false)
          leaveHousehold.mutate(household.id, {
            onSuccess: () => {
              removeLocal(LAST_HOUSEHOLD_KEY)
              showToast({ message: `Left ${household.name}.` })
              navigate('/', { replace: true })
            },
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        }}
      />
    </AppShell>
  )
}

/* ── Household name ───────────────────────────────────────────────────────── */

function NameSection({
  householdId,
  name,
  canEdit,
}: {
  householdId: string
  name: string
  canEdit: boolean
}) {
  const rename = useRenameHousehold(householdId)
  const { showToast } = useToast()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setValue(name), [name])

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (value.trim().length === 0) {
      setError('Give the household a name.')
      return
    }
    setError(null)
    rename.mutate(value, {
      onSuccess: () => {
        setEditing(false)
        showToast({ message: 'Household renamed.' })
      },
      onError: (e) => setError((e as Error).message),
    })
  }

  return (
    <SettingsSection title="Household name">
      {editing ? (
        <form onSubmit={save} className="space-y-3 px-4 py-3" noValidate>
          {error ? <ErrorBanner>{error}</ErrorBanner> : null}
          <TextField
            label="Name"
            value={value}
            maxLength={60}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary flex-1"
              onClick={() => {
                setEditing(false)
                setError(null)
                setValue(name)
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 gap-2" disabled={rename.isPending}>
              {rename.isPending ? <Spinner /> : <Check className="h-4 w-4" aria-hidden />}
              Save
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-larder-950 dark:text-larder-50">
            {name}
          </span>
          {canEdit ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="tap shrink-0 gap-1.5 rounded-xl px-2 text-sm font-medium text-larder-700 dark:text-larder-300"
            >
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </button>
          ) : (
            <span className="shrink-0 text-xs text-larder-500">Admins only</span>
          )}
        </div>
      )}
    </SettingsSection>
  )
}


function CurrencySection({
  householdId,
  currency,
  canEdit,
}: {
  householdId: string
  currency: string | null
  canEdit: boolean
}) {
  const setCurrency = useSetHouseholdCurrency(householdId)
  const { showToast } = useToast()
  // Show the new choice straight away; the household refetch catches up after.
  const shown = setCurrency.isPending && setCurrency.variables ? setCurrency.variables : currencyOf({ currency })
  const known = CURRENCIES.some((c) => c.code === shown)

  return (
    <SettingsSection
      title="Currency"
      description={
        currency
          ? 'Used for prices and list budgets, for everyone in the household.'
          : 'Guessed from this device. Pick one so everyone sees the same.'
      }
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <label htmlFor="household-currency" className="min-w-0 flex-1 text-sm font-medium text-larder-950 dark:text-larder-50">
          Prices in
        </label>
        {canEdit ? (
          <select
            id="household-currency"
            value={shown}
            disabled={setCurrency.isPending}
            onChange={(e) => {
              const next = e.target.value
              setCurrency.mutate(next, {
                onSuccess: () => showToast({ message: `Prices now show in ${next}.` }),
                onError: (err) => showToast({ message: (err as Error).message, tone: 'error' }),
              })
            }}
            className="field w-auto max-w-[14rem] py-2 text-sm"
          >
            {known ? null : <option value={shown}>{shown}</option>}
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="shrink-0 text-sm font-medium text-larder-700 dark:text-larder-300">{shown}</span>
        )}
      </div>
    </SettingsSection>
  )
}
