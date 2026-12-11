/**
 * Larder — Siri / Apple Shortcuts endpoint.
 *
 *   POST /functions/v1/siri
 *   Authorization: Bearer larder_<32 hex chars>
 *   Content-Type: application/json
 *
 *   { "action": "add",   "text": "milk, eggs, and two loaves of bread" }
 *   { "action": "read"  }
 *   { "action": "check", "text": "milk" }
 *
 * Design rules that are not negotiable here:
 *
 *  - Every response is HTTP 200, including failures. A non-200 makes Shortcuts
 *    throw its own opaque error instead of speaking the explanation, so the
 *    user hears nothing useful. Failure is signalled by `ok: false` plus a
 *    `spoken` sentence.
 *  - `spoken` is read aloud by Siri. It is ordinary English — never JSON, never
 *    an id, never "Successfully inserted 3 records".
 *  - The token is the authorisation boundary. This runs on the service role,
 *    which bypasses RLS entirely, so every query is scoped to the token's
 *    list_id by hand and membership is re-verified on each call.
 */

import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2'
import { classify, matchListName, requestedList, splitForWhom, splitItems, stripRequest, tokenize } from '../_shared/catalog.ts'

/* ── Types ────────────────────────────────────────────────────────────────── */

type Action = 'add' | 'read' | 'check'

type SiriRequest = {
  action: Action
  text?: string
}

type ItemRow = {
  id: string
  name: string
  quantity: string | null
  category: string | null
  checked: boolean
  private_to?: string | null
}

/**
 * The service role bypasses RLS, so every read is narrowed by hand to what the
 * token's owner may see: shared rows, plus their own "Only me" ones.
 */
function visibleTo(userId: string): string {
  return `private_to.is.null,private_to.eq.${userId}`
}

type TokenRow = {
  id: string
  user_id: string
  list_id: string
  revoked_at: string | null
}

/* ── CORS ─────────────────────────────────────────────────────────────────── */

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

function speak(spoken: string, extra: Record<string, unknown> = {}, ok = true): Response {
  return new Response(JSON.stringify({ ok, spoken, ...extra }), {
    // Always 200. See the header comment.
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

/* ── Parsing ──────────────────────────────────────────────────────────────── */

const SPELLED: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6',
  seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
  a: '1', an: '1', couple: '2', dozen: '12',
}

const UNITS = [
  'kg', 'kgs', 'g', 'gram', 'grams', 'lb', 'lbs', 'oz', 'l', 'litre', 'litres',
  'liter', 'liters', 'ml', 'cl', 'pack', 'packs', 'pk', 'pkt', 'punnet', 'punnets',
  'bunch', 'bunches', 'tin', 'tins', 'can', 'cans', 'jar', 'jars', 'box',
  'boxes', 'bottle', 'bottles', 'bag', 'bags', 'dozen', 'doz',
].join('|')

const NUMBER_WITH_UNIT = new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})\\b\\s*(?:of\\s+)?`, 'i')
const BARE_NUMBER = /^(\d+(?:[.,]\d+)?)\s*(?:x|×)?\s+/i
// Alternation order matters: `a dozen` must be tried before bare `a`, or
// "a dozen eggs" parses as one "dozen eggs". The bare article is included
// because dictation produces "a loaf of bread" constantly.
const SPELLED_LEADING = new RegExp(
  '^(?:half\\s+a\\s+dozen|(?:a|an)\\s+(?:couple|dozen)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|an|a)\\b\\s*(?:of\\s+)?',
  'i',
)

function tidy(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function parseItem(raw: string): { name: string; quantity: string | null } {
  const input = tidy(raw)
  if (input.length === 0) return { name: '', quantity: null }

  const withUnit = NUMBER_WITH_UNIT.exec(input)
  if (withUnit) {
    const rest = tidy(input.slice(withUnit[0].length))
    if (rest.length > 0) {
      const unit = withUnit[2].toLowerCase()
      const amount = withUnit[1].replace(',', '.')
      return { quantity: `${amount}${unit.length <= 2 ? '' : ' '}${unit}`, name: rest }
    }
  }

  const spelled = SPELLED_LEADING.exec(input)
  if (spelled) {
    const rest = tidy(input.slice(spelled[0].length))
    if (rest.length > 0) {
      const phrase = spelled[0].trim().toLowerCase()
      if (phrase === 'a' || phrase === 'an') return { quantity: null, name: rest }
      if (phrase.startsWith('half')) return { quantity: '6', name: rest }
      const words = phrase.replace(/\s+of$/, '').split(/\s+/)
      return { quantity: SPELLED[words[words.length - 1]] ?? '1', name: rest }
    }
  }

  const bare = BARE_NUMBER.exec(input)
  if (bare) {
    const rest = tidy(input.slice(bare[0].length))
    if (rest.length > 0) return { quantity: bare[1].replace(',', '.'), name: rest }
  }

  return { quantity: null, name: input }
}

function listToSentence(parts: readonly string[]): string {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
}

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm
}

function spokenItem(item: { name: string; quantity: string | null }): string {
  return item.quantity ? `${item.quantity} ${item.name}` : item.name
}

/* ── Token handling ───────────────────────────────────────────────────────── */

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization') ?? request.headers.get('authorization')
  if (!header) return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  if (!match) return null
  const token = match[1].trim()
  return token.length > 0 ? token : null
}

/* ── Handlers ─────────────────────────────────────────────────────────────── */

/** Same item, however it was phrased: "Eggs" = "egg", "Tomatoes" = "tomato". */
function itemKey(name: string): string {
  return tokenize(name).join(' ')
}

/** A household's own aisle corrections beat the built-in catalog. */
function categoriseWithRules(name: string, rules: ReadonlyArray<{ keyword: string; category: string }>): string {
  const words = ` ${itemKey(name)} `
  let best: { length: number; category: string } | null = null
  for (const rule of rules) {
    const keyword = itemKey(rule.keyword)
    if (keyword.length === 0 || !words.includes(` ${keyword} `)) continue
    if (!best || keyword.length > best.length) best = { length: keyword.length, category: rule.category }
  }
  return best?.category ?? classify(name)
}

async function handleAdd(
  db: SupabaseClient,
  token: TokenRow,
  householdId: string,
  text: string | undefined,
): Promise<Response> {
  // People talk to Siri in sentences: "can you add milk and eggs to the list".
  const request = stripRequest(text ?? '')
  const parsed = splitItems(request)
    .map(parseItem)
    .filter((item) => item.name.length > 0)

  if (parsed.length === 0) {
    return speak('I didn’t catch that. Try again with what you need.', {}, false)
  }

  // "…to the Christmas list": everything still goes on the main list, and is
  // also put on that list. A list is never created by voice.
  const spokenList = requestedList(text ?? '')

  const [{ data: existingRows, error: existingError }, { data: ruleRows }, { data: listRows }, { data: memberRows }] = await Promise.all([
    db.from('items').select('id, name, quantity, category, checked, for_whom, private_to').eq('list_id', token.list_id).or(visibleTo(token.user_id)),
    db.from('category_rules').select('keyword, category').eq('household_id', householdId),
    spokenList
      ? db.from('sublists').select('id, name, private_to').eq('list_id', token.list_id).or(visibleTo(token.user_id))
      : Promise.resolve({ data: [] as Array<{ id: string; name: string; private_to: string | null }> }),
    db.from('household_members').select('user_id').eq('household_id', householdId),
  ])
  const target = spokenList
    ? matchListName(spokenList, (listRows ?? []) as Array<{ id: string; name: string; private_to: string | null }>)
    : null
  // Adding to your own "Only me" list makes the new items private too.
  const privateTarget = Boolean(target?.private_to)
  // Set on every reply that touched something private, so the entry point
  // doesn't push the spoken words to the household.
  let touchedPrivate = privateTarget
  if (existingError) {
    console.error('siri/add could not read the list', existingError)
    return speak('I couldn’t reach your list just now. Try again in a moment.', {}, false)
  }

  // "a book for Mia": who it's for, when Mia is someone this household knows.
  const memberIds = ((memberRows ?? []) as Array<{ user_id: string }>).map((m) => m.user_id)
  const { data: profileRows } = memberIds.length > 0
    ? await db.from('profiles').select('display_name').in('id', memberIds)
    : { data: [] }
  const knownNames = [
    ...((profileRows ?? []) as Array<{ display_name: string | null }>).map((p) => p.display_name ?? ''),
    ...((existingRows ?? []) as Array<{ for_whom: string | null }>).map((r) => r.for_whom ?? ''),
  ].filter((n) => n.trim().length > 0)
  const drafts = parsed.map((item) => {
    const split = splitForWhom(item.name, knownNames)
    return { ...item, name: split.name.slice(0, 200), forWhom: split.forWhom }
  })

  const existing = new Map<string, ItemRow>()
  for (const row of (existingRows ?? []) as ItemRow[]) existing.set(itemKey(row.name), row)
  const rules = (ruleRows ?? []) as Array<{ keyword: string; category: string }>

  // Already on the list and not ticked: leave it. Ticked off earlier: put it
  // back rather than adding a second row. Said twice in one breath: once.
  const seen = new Set<string>()
  const toInsert: Array<(typeof drafts)[number] & { id: string }> = []
  const toRestore: ItemRow[] = []
  const alreadyThere: ItemRow[] = []
  for (const draft of drafts) {
    const key = itemKey(draft.name)
    if (seen.has(key)) continue
    seen.add(key)
    const match = existing.get(key)
    if (!match) toInsert.push({ ...draft, id: crypto.randomUUID() })
    else if (match.checked) toRestore.push(match)
    else alreadyThere.push(match)
  }

  const base = Date.now()
  if (toInsert.length > 0) {
    const { error } = await db.from('items').insert(
      toInsert.map((draft, index) => ({
        id: draft.id,
        list_id: token.list_id,
        name: draft.name,
        quantity: draft.quantity,
        for_whom: draft.forWhom,
        category: categoriseWithRules(draft.name, rules),
        source: 'siri',
        // No JWT on this request, so the trigger leaves added_by alone and
        // trusts what we send — the token's owner is the actor.
        added_by: token.user_id,
        private_to: privateTarget ? token.user_id : null,
        sort_order: base + index,
      })),
    )
    if (error) {
      console.error('siri/add insert failed', error)
      return speak('I couldn’t add that to your list just now. Try again in a moment.', {}, false)
    }
  }

  if (toRestore.length > 0) {
    const { error } = await db
      .from('items')
      .update({ checked: false, checked_by: null, checked_at: null })
      .in('id', toRestore.map((item) => item.id))
    if (error) {
      console.error('siri/add could not restore ticked items', error)
      return speak('I couldn’t add that to your list just now. Try again in a moment.', {}, false)
    }
  }

  if (toRestore.some((item) => item.private_to)) touchedPrivate = true

  const added = [
    ...toInsert.map((d) => (d.forWhom ? `${spokenItem(d)} for ${d.forWhom}` : spokenItem(d))),
    ...toRestore.map((item) => item.name),
  ]

  if (target) {
    // Things already on the main list still go on the named list.
    // A private item can't go on a shared list (the database refuses it).
    const linkable = (i: ItemRow) => privateTarget || !i.private_to
    const ids = [
      ...toInsert.map((d) => d.id),
      ...toRestore.filter(linkable).map((i) => i.id),
      ...alreadyThere.filter(linkable).map((i) => i.id),
    ]
    const { error } = ids.length === 0
      ? { error: null }
      : await db
        .from('sublist_items')
        .upsert(
          ids.map((item_id) => ({ sublist_id: target.id, item_id, list_id: token.list_id })),
          { onConflict: 'sublist_id,item_id', ignoreDuplicates: true },
        )
    if (error) {
      console.error('siri/add could not link items to the named list', error)
      const what = added.length > 0 ? `Added ${listToSentence(added)} to your list, but` : 'I'
      return speak(`${what} couldn’t put ${plural(ids.length, 'it', 'them')} on ${target.name}.`, { added: added.length }, added.length > 0)
    }
    const all = [...added, ...alreadyThere.filter(linkable).map((item) => item.name)]
    return speak(`Added ${listToSentence(all)} to ${target.name}.`, {
      added: added.length,
      list: target.name,
      // Tells the entry point not to push this to the household.
      private: touchedPrivate,
    }, true)
  }

  const parts: string[] = []
  if (added.length > 0) parts.push(`Added ${listToSentence(added)}.`)
  if (alreadyThere.length > 0) {
    parts.push(
      `${listToSentence(alreadyThere.map((item) => item.name))} ${plural(alreadyThere.length, 'was', 'were')} already on the list.`,
    )
  }
  if (spokenList && added.length > 0) {
    parts.push(`I couldn’t find a list called ${spokenList}, so ${plural(added.length, 'it’s', 'they’re')} on the main list.`)
  }

  return speak(parts.join(' '), {
    added: added.length,
    already: alreadyThere.map((item) => item.name),
    private: touchedPrivate,
  }, added.length > 0)
}

async function handleRead(db: SupabaseClient, token: TokenRow): Promise<Response> {
  const { data, error } = await db
    .from('items')
    .select('id, name, quantity, category, checked')
    .eq('list_id', token.list_id)
    .or(visibleTo(token.user_id))
    .eq('checked', false)
    .order('sort_order', { ascending: true })
    .limit(100)

  if (error) {
    console.error('siri/read select failed', error)
    return speak('I couldn’t reach your list just now. Try again in a moment.', {}, false)
  }

  const items = (data ?? []) as ItemRow[]
  if (items.length === 0) {
    return speak('Your list is empty. Nothing to pick up.', { items: [] })
  }

  const names = items.map((item) => spokenItem(item))
  return speak(
    `You have ${items.length} ${plural(items.length, 'item', 'items')}: ${listToSentence(names)}.`,
    {
      count: items.length,
      // `category` is here for the Scriptable home-screen widget, which groups
      // by aisle. Additive, so existing Shortcuts are unaffected.
      items: items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        category: item.category,
      })),
    },
  )
}

async function handleCheck(
  db: SupabaseClient,
  token: TokenRow,
  text: string | undefined,
): Promise<Response> {
  if (!text || tidy(text).length === 0) {
    return speak('I didn’t catch what to check off.', {}, false)
  }

  const { data, error } = await db
    .from('items')
    .select('id, name, quantity, category, checked')
    .eq('list_id', token.list_id)
    .or(visibleTo(token.user_id))
    .eq('checked', false)
    .limit(200)

  if (error) {
    console.error('siri/check select failed', error)
    return speak('I couldn’t reach your list just now. Try again in a moment.', {}, false)
  }

  const items = (data ?? []) as ItemRow[]
  if (items.length === 0) {
    return speak('There’s nothing left on your list to check off.', {}, false)
  }

  // Match on the parsed name so "check off two loaves of bread" still finds
  // "loaves of bread". Exact first, then substring either way round.
  const target = parseItem(text).name.toLowerCase()
  const exact = items.find((item) => item.name.toLowerCase() === target)
  const partial =
    exact ??
    items.find((item) => item.name.toLowerCase().includes(target)) ??
    items.find((item) => target.includes(item.name.toLowerCase()))

  if (!partial) {
    return speak(`I couldn’t find ${target} on your list.`, {}, false)
  }

  const { error: updateError } = await db
    .from('items')
    .update({ checked: true, checked_by: token.user_id, checked_at: new Date().toISOString() })
    .eq('id', partial.id)
    .eq('list_id', token.list_id)
    .or(visibleTo(token.user_id))

  if (updateError) {
    console.error('siri/check update failed', updateError)
    return speak('I couldn’t check that off just now. Try again in a moment.', {}, false)
  }

  return speak(`Checked off ${partial.name}.`, { checked: { name: partial.name } })
}

/* ── Entry point ──────────────────────────────────────────────────────────── */

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
  }

  if (request.method !== 'POST') {
    return speak('That request wasn’t something Larder understands.', {}, false)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  // Injected by the platform at runtime. Never hardcoded, never set as a
  // secret — the SUPABASE_ prefix is reserved and `secrets set` rejects it.
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('siri: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing from the environment')
    return speak('Larder isn’t set up correctly on the server yet.', {}, false)
  }

  const presented = bearerToken(request)
  if (!presented) {
    return speak('This shortcut isn’t connected to Larder. Add your token in the app’s settings.', {}, false)
  }

  let body: SiriRequest
  try {
    const parsed: unknown = await request.json()
    if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object')
    const candidate = parsed as Record<string, unknown>
    const action = candidate.action
    if (action !== 'add' && action !== 'read' && action !== 'check') {
      return speak('I can add things, read the list, or check something off.', {}, false)
    }
    body = {
      action,
      text: typeof candidate.text === 'string' ? candidate.text : undefined,
    }
  } catch {
    return speak('I couldn’t understand that request.', {}, false)
  }

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const tokenHash = await sha256Hex(presented)
  const { data: tokenRow, error: tokenError } = await db
    .from('api_tokens')
    .select('id, user_id, list_id, revoked_at')
    .eq('token_hash', tokenHash)
    .maybeSingle()

  if (tokenError) {
    console.error('siri: token lookup failed', tokenError)
    return speak('Larder couldn’t check your access just now. Try again in a moment.', {}, false)
  }

  if (!tokenRow) {
    return speak('That token isn’t valid for Larder. Generate a new one in the app.', {}, false)
  }

  const token = tokenRow as TokenRow
  if (token.revoked_at !== null) {
    return speak('That token has been revoked. Generate a new one in the app.', {}, false)
  }

  // The service role bypasses RLS, so the stored list binding is not by itself
  // proof of anything. Confirm the token's owner is *still* in the household
  // that owns this list — otherwise an evicted member keeps voice access.
  //
  // Two plain queries rather than an embedded join: lists and household_members
  // have no direct foreign key between them (both point at households), so
  // PostgREST cannot infer the relationship and `household_members!inner(...)`
  // fails at runtime with "could not find a relationship".
  const { data: list, error: listError } = await db
    .from('lists')
    .select('id, household_id')
    .eq('id', token.list_id)
    .maybeSingle()

  if (listError) {
    console.error('siri: list lookup failed', listError)
    return speak('Larder couldn’t check your access just now. Try again in a moment.', {}, false)
  }

  if (!list) {
    return speak('That list no longer exists.', {}, false)
  }

  const { data: membership, error: membershipError } = await db
    .from('household_members')
    .select('user_id, role')
    .eq('household_id', (list as { household_id: string }).household_id)
    .eq('user_id', token.user_id)
    .maybeSingle()

  if (membershipError) {
    console.error('siri: membership check failed', membershipError)
    return speak('Larder couldn’t check your access just now. Try again in a moment.', {}, false)
  }

  if (!membership) {
    return speak('You no longer have access to that list.', {}, false)
  }

  // A member who minted a token and was later demoted to viewer keeps read
  // access, but must not write through the service-role client.
  if (body.action !== 'read' && (membership as { role?: string }).role === 'viewer') {
    return speak('You have view-only access to this list, so I can read it out but not change it.', {}, false)
  }

  // Best-effort: a failure here must not cost the user their action.
  const touch = db
    .from('api_tokens')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', token.id)
    .then(({ error }) => {
      if (error) console.error('siri: could not stamp last_used_at', error)
    })

  let response: Response
  switch (body.action) {
    case 'add':
      response = await handleAdd(db, token, (list as { household_id: string }).household_id, body.text)
      // Only nudge housemates about an add that actually happened. speak()
      // always answers 200, so success is the ok flag in the body.
      const result = (await response.clone().json()) as { ok?: unknown; private?: unknown }
      const added = result.ok === true
      // Never push an "Only me" add to the rest of the household.
      if (added && result.private !== true && body.text) {
        const clean = stripRequest(body.text)
        const householdId = (list as { household_id: string }).household_id
        // Never block Siri's voice reply on the push — but keep the isolate
        // alive until it is sent, or the runtime may kill the request mid-way.
        const push = fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/notify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            list_id: token.list_id,
            actor_id: token.user_id,
            title: 'Added via Siri',
            body: clean.slice(0, 140),
            url: `/h/${householdId}`,
          }),
        })
          .then((res) => {
            // 503 = push not configured on this deployment, which is fine.
            if (!res.ok && res.status !== 503) console.error('siri: notify returned', res.status)
          })
          .catch((error: unknown) => console.error('siri: notify failed', error))
        const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime
        runtime?.waitUntil(push)
      }
      break
    case 'read':
      response = await handleRead(db, token)
      break
    case 'check':
      response = await handleCheck(db, token, body.text)
      break
  }

  await touch
  return response
})
