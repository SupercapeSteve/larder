import { queryClient } from '@/lib/queryClient'

/**
 * Instant open: the list, households and dishes are saved on this device per
 * account, put back into the query cache the moment the session is known, and
 * then refreshed from the server in the background (they're restored as stale).
 *
 * Only list data is kept (no tokens, no settings secrets). The copy is removed
 * on sign-out and whenever a different account signs in.
 */

const PREFIX = 'larder.cache.v1.'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const KEPT = new Set(['profile', 'households', 'household', 'members', 'lists', 'items', 'sublists', 'sublist-items'])

type Saved = { at: number; queries: { key: readonly unknown[]; data: unknown; updatedAt: number }[] }

let currentUser: string | null = null
let unsubscribe: (() => void) | null = null
let timer: number | null = null

function kept(key: readonly unknown[]): boolean {
  return typeof key[0] === 'string' && KEPT.has(key[0])
}

function save() {
  timer = null
  if (!currentUser) return
  const queries = queryClient
    .getQueryCache()
    .getAll()
    .filter((q) => kept(q.queryKey) && q.state.status === 'success' && q.state.data !== undefined)
    .map((q) => ({ key: q.queryKey, data: q.state.data, updatedAt: q.state.dataUpdatedAt }))
  try {
    localStorage.setItem(PREFIX + currentUser, JSON.stringify({ at: Date.now(), queries } satisfies Saved))
  } catch {
    // Storage full or blocked: instant open is a nicety, the app works without it.
  }
}

function scheduleSave() {
  if (timer === null) timer = window.setTimeout(save, 700)
}

function onHide() {
  if (document.visibilityState === 'hidden' && timer !== null) {
    window.clearTimeout(timer)
    save()
  }
}

/** Put this account's saved data back, then keep the copy up to date. */
export function startPersistedCache(userId: string): void {
  if (currentUser === userId) return
  stopPersistedCache()
  currentUser = userId
  try {
    const raw = localStorage.getItem(PREFIX + userId)
    const saved = raw ? (JSON.parse(raw) as Saved) : null
    if (saved && Date.now() - saved.at < MAX_AGE_MS) {
      for (const q of saved.queries) {
        if (kept(q.key) && queryClient.getQueryData(q.key) === undefined) {
          queryClient.setQueryData(q.key, q.data, { updatedAt: q.updatedAt })
          // Shown at once, but always refreshed when a screen uses it.
          void queryClient.invalidateQueries({ queryKey: q.key, exact: true, refetchType: 'none' })
        }
      }
    }
  } catch {
    localStorage.removeItem(PREFIX + userId)
  }
  unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && kept(event.query.queryKey)) scheduleSave()
    else if (event.type === 'removed' && kept(event.query.queryKey)) scheduleSave()
  })
  document.addEventListener('visibilitychange', onHide)
}

export function stopPersistedCache(): void {
  unsubscribe?.()
  unsubscribe = null
  if (timer !== null) window.clearTimeout(timer)
  timer = null
  document.removeEventListener('visibilitychange', onHide)
  currentUser = null
}

/** Forget every saved copy on this device (sign-out, account switch). */
export function clearPersistedCache(): void {
  stopPersistedCache()
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    // Nothing to clear.
  }
}
