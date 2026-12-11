import { readLocal, writeLocal } from '@/lib/storage'

/**
 * Which list each household was last open on, so the app reopens there.
 * Stored per device: a phone and a laptop can sit on different lists.
 */

const ALL = 'all'
const key = (householdId: string) => `lastList.${householdId}`

export function rememberList(householdId: string, sublistId: string | null): void {
  writeLocal(key(householdId), sublistId ?? ALL)
}

/** The list to reopen, or null for everything. */
export function lastListOf(householdId: string): string | null {
  const value = readLocal(key(householdId))
  return value && value !== ALL ? value : null
}

/** Where opening a household lands: its tiles, or straight into the list. */
export function householdHome(householdId: string, openOnLists: boolean): string {
  return openOnLists ? `/h/${householdId}/lists` : `/h/${householdId}`
}

/** A link into one list ("all" for everything), overriding the remembered one. */
export function listPath(householdId: string, sublistId: string | null): string {
  return `/h/${householdId}?list=${sublistId ?? ALL}`
}

/** Read `?list=`: undefined when absent, null for everything, else the id. */
export function listFromSearch(search: URLSearchParams): string | null | undefined {
  const value = search.get('list')
  if (value === null) return undefined
  return value === ALL ? null : value
}
