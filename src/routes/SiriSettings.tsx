import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronDown, Copy, KeyRound, Mic, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorBanner, FullPageSpinner, Spinner } from '@/components/ui'
import { ErrorState } from '@/components/ErrorState'
import { useToast } from '@/components/Toast'
import { useDefaultList, useHouseholds } from '@/hooks/useHouseholds'
import { useApiTokens, useCreateApiToken, useRevokeApiToken } from '@/hooks/useApiTokens'
import { can } from '@/lib/permissions'
import { copyToClipboard } from '@/lib/clipboard'
import { functionsBaseUrl } from '@/lib/env'
import { deviceLabel, SIRI_PHRASE, SIRI_SHORTCUT_URL } from '@/lib/siri'
import type { ApiToken } from '@/types/database'

const ENDPOINT = `${functionsBaseUrl}/siri`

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

  const [minted, setMinted] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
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

  async function copy(text: string, what: string): Promise<boolean> {
    const ok = await copyToClipboard(text)
    showToast({
      message: ok ? `${what} copied.` : `Couldn't copy the ${what.toLowerCase()}.`,
      tone: ok ? 'neutral' : 'error',
    })
    return ok
  }

  function getKey() {
    createToken.mutate(deviceLabel(), {
      onSuccess: (result) => setMinted(result.plaintext),
    })
  }

  async function copyKeyAndOpenShortcut() {
    if (!minted) return
    const ok = await copyToClipboard(minted)
    if (!ok) {
      showToast({ message: 'Couldn’t copy your key. Copy it by hand below.', tone: 'error' })
      return
    }
    setCopied(true)
    if (SIRI_SHORTCUT_URL) window.location.href = SIRI_SHORTCUT_URL
  }

  return (
    <AppShell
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
      <div className="space-y-6 py-4 pb-10">
        {/* ── Set up ────────────────────────────────────────────────────── */}
        <section className="card p-4 min-[380px]:p-5" aria-labelledby="siri-heading">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-300">
              <Mic className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 id="siri-heading" className="text-base font-semibold text-larder-950 dark:text-larder-50">
                Add to the list with Siri
              </h2>
              <p className="mt-1 text-sm text-larder-700 dark:text-larder-300">
                Say <strong>“Hey Siri, {SIRI_PHRASE}”</strong>, then say what you need, like “milk,
                eggs and two loaves of bread”. Things already on the list aren’t added twice.
              </p>
            </div>
          </div>

          {!canUseSiri ? (
            <p className="mt-4 text-sm text-larder-600 dark:text-larder-400">
              You have view-only access to this household, so Siri can’t add to this list for you.
            </p>
          ) : (
            <>
              {createToken.isError ? (
                <div className="mt-4">
                  <ErrorBanner>{(createToken.error as Error).message}</ErrorBanner>
                </div>
              ) : null}

              <ol className="mt-5 space-y-4">
                <Step number={1} done={minted !== null} title="Get your Siri key">
                  {minted ? (
                    <p className="text-xs text-larder-600 dark:text-larder-400">
                      Ready. It’s only shown on this screen, so finish setting up before you leave.
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary mt-2 w-full gap-2 min-[380px]:w-auto"
                      disabled={createToken.isPending}
                      onClick={getKey}
                    >
                      {createToken.isPending ? <Spinner /> : <KeyRound className="h-4 w-4" aria-hidden />}
                      Get my key
                    </button>
                  )}
                </Step>

                {SIRI_SHORTCUT_URL ? (
                  <>
                    <Step number={2} done={copied} title="Add the shortcut">
                      <button
                        type="button"
                        className="btn-primary mt-2 w-full gap-2 min-[380px]:w-auto"
                        disabled={!minted}
                        onClick={() => void copyKeyAndOpenShortcut()}
                      >
                        <Copy className="h-4 w-4" aria-hidden />
                        Copy key &amp; open Shortcuts
                      </button>
                    </Step>
                    <Step number={3} done={false} title="Paste your key">
                      <p className="text-xs text-larder-600 dark:text-larder-400">
                        In Shortcuts, tap <em>Set Up Shortcut</em>, paste when it asks for your key,
                        then tap <em>Add Shortcut</em>. That’s it.
                      </p>
                    </Step>
                  </>
                ) : (
                  <Step number={2} done={false} title="Build the shortcut once">
                    <p className="text-xs text-larder-600 dark:text-larder-400">
                      The shared shortcut hasn’t been published yet. Build it on one iPhone with the
                      steps below. Once it’s shared, everyone else sets up with two taps here.
                    </p>
                  </Step>
                )}
              </ol>

              {minted ? (
                <div className="mt-4 rounded-xl bg-larder-100 p-3 dark:bg-larder-950">
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-larder-500">
                    Your key
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all font-mono text-xs text-larder-900 dark:text-larder-100">
                      {minted}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copy(minted, 'Key')}
                      className="tap shrink-0 rounded-lg text-larder-500 hover:text-larder-800 dark:hover:text-larder-200"
                      aria-label="Copy key"
                    >
                      <Copy className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>

        {/* ── Connected devices ─────────────────────────────────────────── */}
        <section aria-labelledby="tokens-heading">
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

        {/* ── Building the shared shortcut (once) ───────────────────────── */}
        <details className="card group p-4 min-[380px]:p-5" open={!SIRI_SHORTCUT_URL}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-larder-950 dark:text-larder-50">
            Build the shortcut yourself
            <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-sm text-larder-700 dark:text-larder-300">
            <li>
              In Shortcuts, tap <em>+</em> and name the shortcut <strong>{SIRI_PHRASE}</strong>. The
              name is what you say to Siri.
            </li>
            <li>
              Add <em>Ask for Input</em>, type Text, prompt <em>What do you need?</em>
            </li>
            <li>
              Add <em>Text</em> and paste your key into it.
            </li>
            <li>
              Add <em>Get Contents of URL</em> with this URL:
              <CopyRow value={ENDPOINT} onCopy={() => void copy(ENDPOINT, 'URL')} />
              Method <code className="font-mono">POST</code>. Header{' '}
              <code className="font-mono">Authorization</code> = <code className="font-mono">Bearer </code>
              followed by the <em>Text</em> from step 3. Request Body <em>JSON</em>:{' '}
              <code className="font-mono">action</code> = <code className="font-mono">add</code>,{' '}
              <code className="font-mono">text</code> = <em>Provided Input</em>.
            </li>
            <li>
              Add <em>Get Dictionary Value</em> for <code className="font-mono">spoken</code>, then{' '}
              <em>Speak Text</em>.
            </li>
            <li>
              To share it with the household: if your iPhone offers import questions for the
              shortcut, add one for the <em>Text</em> from step 3 (“Paste your Larder key”) and
              clear your own key out of it. Then{' '}
              <em>Share → Copy iCloud Link</em>, and set that link as the app’s{' '}
              <code className="font-mono">VITE_SIRI_SHORTCUT_URL</code>.
            </li>
          </ol>
          <p className="mt-3 text-xs text-larder-500">
            Larder can’t ship the shortcut file itself. Apple only installs shortcuts that were
            shared from an iPhone, so someone has to build it once. Siri runs a shortcut by its
            name and doesn’t pass along the rest of the sentence, which is why it asks what to add.
          </p>
        </details>
      </div>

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

function Step({
  number,
  done,
  title,
  children,
}: {
  number: number
  done: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <li className="flex gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          done
            ? 'bg-larder-600 text-white dark:bg-larder-500'
            : 'bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-300'
        }`}
        aria-hidden
      >
        {done ? <Check className="h-4 w-4" /> : number}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-medium text-larder-950 dark:text-larder-50">{title}</p>
        {children}
      </div>
    </li>
  )
}

function CopyRow({ value, onCopy }: { value: string; onCopy: () => void }) {
  return (
    <span className="my-1.5 flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all rounded-lg bg-larder-100 px-2 py-1.5 font-mono text-xs text-larder-900 dark:bg-larder-950 dark:text-larder-100">
        {value}
      </code>
      <button
        type="button"
        onClick={onCopy}
        className="tap shrink-0 rounded-lg text-larder-500 hover:text-larder-800 dark:hover:text-larder-200"
        aria-label={`Copy ${value}`}
      >
        <Copy className="h-4 w-4" aria-hidden />
      </button>
    </span>
  )
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'unknown'
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
