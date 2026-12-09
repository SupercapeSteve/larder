import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Link } from '@/components/Link'
import { ArrowLeft, KeyRound, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorBanner, FullPageSpinner, Spinner } from '@/components/ui'
import { SiriGuideBody } from '@/routes/SiriGuide'
import { ErrorState } from '@/components/ErrorState'
import { useToast } from '@/components/Toast'
import { useDefaultList, useHouseholds } from '@/hooks/useHouseholds'
import { useApiTokens, useCreateApiToken, useRevokeApiToken } from '@/hooks/useApiTokens'
import { can } from '@/lib/permissions'
import { connectShortcutUrl, deviceLabel, SHORTCUT_NAME, SIRI_SHORTCUT_URL } from '@/lib/siri'
import type { ApiToken } from '@/types/database'


export default function SiriSettings() {
  const { householdId } = useParams<{ householdId: string }>()
  const householdsQuery = useHouseholds()
  const { list, isPending } = useDefaultList(householdId)
  const { showToast } = useToast()

  const household = householdsQuery.data?.find((h) => h.id === householdId)
  const canUseSiri = household ? can(household.role, 'useSiri') : true

  const tokensQuery = useApiTokens(list?.id)
  const createToken = useCreateApiToken(list?.id ?? '')
  const revokeToken = useRevokeApiToken()

  const [pendingRevoke, setPendingRevoke] = useState<ApiToken | null>(null)

  if (isPending || householdsQuery.isPending) return <FullPageSpinner label="Loading" />
  if (!list) {
    return (
      <ErrorState
        title="No list here"
        message="This household doesn't have a list yet, so there's nothing to connect Siri to."
      />
    )
  }

  const tokens = (tokensQuery.data ?? []).filter((t) => !t.revoked_at)

  /** Makes a key and hands it straight to the shortcut, which saves it. */
  // After handing off to Shortcuts, coming back here gets a quick check-in:
  // the most common failure is Shortcuts saying it can't find the shortcut,
  // because step 1 was skipped or iOS saved it under another name.
  const handedOff = useRef(false)
  const [backFromShortcuts, setBackFromShortcuts] = useState(false)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && handedOff.current) {
        handedOff.current = false
        setBackFromShortcuts(true)
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  function connect() {
    setBackFromShortcuts(false)
    createToken.mutate(deviceLabel(), {
      onSuccess: (result) => {
        handedOff.current = true
        window.location.href = connectShortcutUrl(result.plaintext)
      },
    })
  }

  const connectAction = !canUseSiri ? (
    <p className="text-sm text-larder-600 dark:text-larder-400">
      You have view-only access to this household, so Siri can’t add to this list for you.
    </p>
  ) : (
    <div className="space-y-2">
      {createToken.isError ? <ErrorBanner>{(createToken.error as Error).message}</ErrorBanner> : null}
      <button type="button" className="btn-primary w-full gap-2" disabled={createToken.isPending} onClick={connect}>
        {createToken.isPending ? <Spinner /> : <KeyRound className="h-4 w-4" aria-hidden />}
        {backFromShortcuts ? 'Connect again' : 'Connect Siri'}
      </button>
      {backFromShortcuts ? (
        <div role="status" className="rounded-2xl border border-larder-200 bg-larder-50 p-3.5 text-sm leading-snug text-larder-800 dark:border-larder-800 dark:bg-larder-900 dark:text-larder-200">
          <p className="font-semibold text-larder-950 dark:text-larder-50">Heard “Siri is connected”? You’re all set.</p>
          <p className="mt-2">
            If Shortcuts said it <b>couldn’t find “{SHORTCUT_NAME}”</b>:
          </p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              {SIRI_SHORTCUT_URL ? (
                <a href={SIRI_SHORTCUT_URL} className="font-semibold text-larder-700 underline dark:text-larder-300">
                  Get the shortcut
                </a>
              ) : (
                'Get the shortcut'
              )}{' '}
              and tap <b>Add Shortcut</b>.
            </li>
            <li>
              In the Shortcuts app, check it’s named exactly <b>{SHORTCUT_NAME}</b> (not “{SHORTCUT_NAME} 1”).
              Rename it if needed.
            </li>
            <li>Come back and tap <b>Connect again</b>.</li>
          </ol>
        </div>
      ) : null}
    </div>
  )

  return (
    <AppShell
      wide
      header={
        <div className="flex min-h-tap items-center gap-1 py-3">
          <Link
            to={`/h/${householdId}/household`}
            className="tap -ml-2 rounded-xl text-larder-700 dark:text-larder-300"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
          <h1 className="text-lg font-semibold tracking-tight">Siri</h1>
        </div>
      }
    >
      <SiriGuideBody
        settingsPath={`/h/${householdId}/siri`}
        connectAction={connectAction}
        afterSetup={
          <section aria-labelledby="tokens-heading" className="max-w-2xl">
            <h2
              id="tokens-heading"
              className="mb-2 px-1 text-sm font-medium text-larder-700 dark:text-larder-300"
            >
              Connected devices
            </h2>
  
            {tokensQuery.isPending ? (
              <div className="card space-y-3 p-4" aria-hidden>
                <div className="skeleton h-4 w-32" />
                <div className="skeleton h-3 w-48" />
              </div>
            ) : tokens.length === 0 ? (
              <p className="card px-4 py-5 text-center text-sm text-larder-600 dark:text-larder-400">
                None yet.
              </p>
            ) : (
              <ul className="card divide-y divide-larder-200 dark:divide-larder-800">
                {tokens.map((token) => (
                  <li key={token.id} className="flex items-center gap-3 px-4 py-3">
                    <KeyRound className="h-5 w-5 shrink-0 text-larder-400" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-larder-950 dark:text-larder-50">
                        {token.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-larder-600 dark:text-larder-400">
                        {token.last_used_at ? `Last used ${formatDate(token.last_used_at)}` : 'Not used yet'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingRevoke(token)}
                      className="tap shrink-0 rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                      aria-label={`Disconnect ${token.label}`}
                    >
                      <Trash2 className="h-5 w-5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
  
          }
      />

      <ConfirmDialog
        open={pendingRevoke !== null}
        title={`Disconnect ${pendingRevoke?.label ?? 'this device'}?`}
        body="Siri on that device stops adding to the list straight away. This can’t be undone."
        confirmLabel="Disconnect"
        tone="danger"
        busy={revokeToken.isPending}
        onCancel={() => setPendingRevoke(null)}
        onConfirm={() => {
          const target = pendingRevoke
          setPendingRevoke(null)
          if (!target) return
          revokeToken.mutate(target.id, {
            onSuccess: () => showToast({ message: `${target.label} disconnected.` }),
            onError: (error) => showToast({ message: (error as Error).message, tone: 'error' }),
          })
        }}
      />
    </AppShell>
  )
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'unknown'
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
