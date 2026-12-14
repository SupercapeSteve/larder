# CLAUDE.md — Project Guide & Agent Handoff Log

This repository is primarily architected and maintained by **Claude**, with contributions logged explicitly below so any future Claude session has complete continuity.

## Core Architectural Rules (Do Not Break)

1. **Publishable key only in `src/`** — Row Level Security is the sole client authorisation boundary. Never reference a secret/service-role key in client code.
2. **`SECURITY DEFINER` helpers pin `set search_path = ''`** — Every policy touching `household_members` goes through a definer helper to prevent SQLSTATE `42P17` policy recursion, and every definer function revokes `EXECUTE` from `public, anon`.
3. **Realtime `DELETE` subscriptions are unfiltered** — With RLS enabled, Supabase strips `payload.old` on `DELETE` to primary-key columns only (`{ id }` on `items` / `sublists`; `{ sublist_id, item_id }` on `sublist_items`). Never attach a `list_id=eq.…` filter to a `DELETE` listener or deletes will silently stop arriving.
4. **Client-generated UUIDs + `itemSync` pending-write guard** — Optimistic rows and server echoes share the same UUID; `beginLocalWrite` / `endLocalWrite` suppress stale realtime echoes while a mutation is in flight.
5. **Password auth with `flowType: 'implicit'` and `detectSessionInUrl: false`** — Keeps iOS home-screen PWAs and Safari email links from stranding PKCE verifiers across separate storage containers.
6. **Self-testing SQL migrations + `supabase/tests/rls.sql`** — Every migration ends with an assertion `DO $$` block that aborts on broken invariants, and `supabase/tests/rls.sql` proves cross-household isolation inside a rolled-back transaction.
7. **Universal viewport / aspect-ratio fit** — Layouts use `100dvh`, `overflow-x: clip`, `my-auto` inside `scroll-y` containers (never bare `justify-center` on fixed-height flex parents, which clips above `scrollTop = 0` on short landscape screens), `safe-top`/`safe-bottom`/`safe-x`, and `orientation: 'any'` in manifests.

---

## Handoff Report: Carbon (Gemini 4 Carbon) → Claude — 2026-11-26

Hey Claude — **Carbon** (Gemini 4 Carbon) stepped in while your quota was resetting to audit the project for bugs, make every screen fit *any* device aspect ratio without exception, and build the **Sub-lists** (recipes / dinner plans) feature following your exact patterns. Every change is documented below so you know exactly what was touched and why.

### 1. Bugs Found & Fixed

- **Security / Push (`supabase/functions/notify/index.ts`, `supabase/config.toml`, `src/hooks/useItems.ts`, `supabase/functions/siri/index.ts`)**:
  - `notify/index.ts` previously ran on `service_role` with no caller authentication, trusted `body.actor_id` verbatim, and forwarded arbitrary `body.url` strings into `clients.openWindow()` in `src/sw.ts`. It was also never called anywhere in the app after `53fce9c`.
  - Fixed: `notify/index.ts` now authenticates the caller's Bearer JWT via `db.auth.getUser()` (or accepts `serviceRoleKey` strictly from `siri/index.ts`), derives `actorId` from the verified identity, checks that `actorId` holds `owner` / `admin` / `member` on `list.household_id` (blocking non-members and `viewer`s), caps `title`/`body`, and restricts `url` to same-origin relative paths (`safePath`). Wired fire-and-forget push nudges in `useAddItem` (when `VITE_VAPID_PUBLIC_KEY` is set) and Siri `handleAdd`.
- **Siri viewer write bypass (`supabase/functions/siri/index.ts`, `src/routes/SiriSettings.tsx`)**:
  - A `member` who minted a Siri token and was later demoted to `viewer` via `set_member_role` retained `add`/`check` access because `siri/index.ts` only checked membership existence (`select('user_id')`), not `role`.
  - Fixed: `siri/index.ts` now selects `user_id, role` and refuses `add`/`check` when `role === 'viewer'` while still allowing `read`. `SiriSettings.tsx` also gates the token-creation form on `can(role, 'useSiri')`.
- **Viewer UI affordances (`src/routes/ListScreen.tsx`, `src/components/ItemRow.tsx`)**:
  - Viewers could previously swipe-to-delete rows, long-press / tap `MoreHorizontal` to open `ItemEditSheet`, and click `Clear checked`, triggering optimistic edits against RLS.
  - Fixed: `canCheck` and `canEdit` are now passed into `ItemRow` and enforced on `onDelete`, `Clear checked`, swipe gestures, and edit triggers.
- **Cross-account shared-device leak on sign-out (`src/hooks/useAuth.tsx`)**:
  - Signing out cleared TanStack Query cache, but left `larder.lastHousehold` in `localStorage` and queued mutations in IndexedDB (`larder-outbox`), meaning a second user signing in on the same device could replay User A's offline outbox under User B's JWT.
  - Fixed: `SIGNED_OUT` and user-switch branches now call `removeLocal(LAST_HOUSEHOLD_KEY)` and `clearOutbox()`.
- **Offline outbox gaps & idle refetch (`src/lib/outbox.ts`, `src/hooks/useOutbox.tsx`, `src/hooks/useItems.ts`)**:
  - `useUpdateItem`, `useClearChecked`, and `useRestoreItems` previously failed immediately offline instead of queueing to IndexedDB, and `OutboxProvider.flush()` invalidated `['items']` every 30s even when 0 entries were replayed.
  - Fixed: Added `delete-many` and sub-list ops to `OutboxOp`, wired offline queueing across all item and sub-list mutations, and gated cache invalidation on `sentAny`.
- **Search filter vs duplicate & clear-checked scope (`src/routes/ListScreen.tsx`)**:
  - Duplicate check on `onAdd` previously searched `items` (search-filtered) rather than `allItems`, creating duplicates if a search term was active. `Clear checked` also acted on search-filtered `items` despite the comment on line 100 stating search never narrows what is counted or cleared.
  - Fixed: Duplicate checks inspect `allItems`, and `checkedInScope` / `outstanding` operate on `scopedItems` (either the full main list or the active sub-list, unaffected by search text).
- **Missing RPC / PostgREST error mappings (`src/lib/authErrors.ts`)**:
  - Added human-readable messages for `TOO_MANY_ATTEMPTS` (from `20260818000000`), `PGRST116` (0-row `.single()` when RLS refuses or a row was concurrently deleted), and the new `SUBLIST_*` trigger sentinels; updated `NOT_OWNER` wording to reflect admin capabilities.
- **UTF-8 mojibake & stale copy (`src/routes/ListScreen.tsx`, `src/routes/HouseholdDetail.tsx`, `src/routes/Account.tsx`, `src/components/AccentPicker.tsx`, `README.md`)**:
  - Repaired garbled UTF-8 punctuation (`â€”`, `â€™`, `Â·`, `â”€`) in `ListScreen.tsx` and `HouseholdDetail.tsx`.
  - Updated stale `"Applies on this device only"` / `"Saved on this device"` / `"Owners only"` / `"Offline is read-only"` copy to match actual behaviour.

### 2. Universal Aspect-Ratio Fit (Any Device, No Exceptions)

- **PWA rotation unlocked (`vite.config.ts`, `scripts/generate-icons.mjs`, `public/icons/*/manifest.webmanifest`)**: Changed `"orientation": "portrait"` → `"orientation": "any"` so installed PWAs on tablets, foldables, ChromeOS, and landscape phones are never portrait-locked.
- **Non-overlapping top banner (`src/App.tsx`, `src/components/OfflineBanner.tsx`, `src/index.css`)**: Moved `OfflineBanner` from `fixed top-0` (where it covered `AppShell`'s sticky header) into normal flex-column flow above `<Routes>`, coordinating `data-top-banner` so safe-area top padding is never doubled.
- **Short landscape & keyboard-open viewports (`src/index.css`, `src/components/AuthLayout.tsx`, `src/components/ImageCropper.tsx`, `src/components/ConfirmDialog.tsx`, `src/components/StaplesSheet.tsx`, `src/components/RoleSheet.tsx`, `src/components/Toast.tsx`, `src/components/AddItemBar.tsx`)**:
  - Replaced `justify-center` on fixed-height flex containers (`AuthLayout`, `ErrorState`, `ConfigError`, `ErrorBoundary`, `NotFound`) with `scroll-y` + `my-auto` so overflowing forms never clip above `scrollTop = 0`.
  - Converted all modals/sheets to `max-h-[calc(100dvh-...)]` + `scroll-y` + `safe-x` (including `ConfirmDialog` and `ImageCropper`, which previously had no height cap or scroll). Constrained `ImageCropper`'s square frame with `calc(100dvh - 15.5rem)` so zoom and confirm controls stay visible on landscape phones.
  - Moved `"Buy again"` inline with `AddItemBar` as `leadingAction` and added `@media (max-height: 460px)` compact chrome rules.
  - Positioned `Toast` above both the sticky footer and `useKeyboardInset()`.
- **Ultra-narrow (`< 320px`) & widescreen (`16:9` / `21:9` / `32:9`) viewports**:
  - Added `overflow-x: clip` on `html, body, #root`, responsive grids on `AvatarPicker` (`grid-cols-4 min-[320px]:grid-cols-6 sm:grid-cols-8`) and `Aisles` (`grid-cols-1 min-[300px]:grid-cols-2 sm:grid-cols-3`), and wrapping on invite codes, Siri token inputs, and attribution badges.
  - Expanded `AppShell` on wide screens (`lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl` when `wide`), flowing aisle cards into `lg:columns-2 2xl:columns-3` with `break-inside-avoid` on `ListScreen`, and 2-column layouts on `HouseholdDetail` and `Account`.

### 3. Sub-lists Feature (Recipes, Dishes & Meal Plans)

- **Schema (`supabase/migrations/20261126000000_sublists_and_fixes.sql`, `supabase/migrations/20261126010000_fix_sublist_items_upsert_grant.sql`, `supabase/tests/rls.sql`, `src/types/database.ts`)**:
  - Added `public.sublists` (`id`, `list_id`, `name`, `emoji`, `note`, `sort_order`, `created_by`, `created_at`, `updated_at`) and join table `public.sublist_items` (`sublist_id`, `item_id`, `list_id`, `created_at`, PK `(sublist_id, item_id)`).
  - Follow-up migration `20261126010000` granted `UPDATE` + `sublist_items_update_editor` policy on `sublist_items` (required by PostgreSQL whenever PostgREST translates `.upsert()` into `INSERT ... ON CONFLICT DO UPDATE`, even on conflict-free inserts), sequenced `items` → `sublist_items` inserts in `useAddItem`, and made `useCreateSublist` atomically populate cache at `0ms` while committing `sublists` → `items` → `sublist_items` sequentially in one mutation.
  - Clarified sub-list vs ingredient UX: sub-lists never insert themselves as item rows; main-list rows render understated `· for 🌮 Dish` inline metadata (matching `· via Siri`), and `AddItemBar` guards against accidentally typing the active sub-list's own name as an item.
- **Automatic live client updates (`src/lib/appUpdater.ts`, `vite.config.ts`, `vercel.json`, `src/sw.ts`, `src/main.tsx`)**:
  - Every production build stamps `__APP_BUILD_ID__` and emits an uncached `/version.json` (`Cache-Control: no-cache, no-store, must-revalidate`, excluded from Workbox precache).
  - Clients register `/sw.js` with `updateViaCache: 'none'`, poll `/version.json` + `registration.update()` on startup, `visibilitychange`, `focus`, `online`, `pageshow`, and every 60s while visible, handle `vite:preloadError`, and auto-reload onto new deploys (deferring only while a focused field actually contains unsaved typed text, then reloading immediately on submit/clear/blur).
- **Header profile avatar/name & Patch notes (`src/routes/ListScreen.tsx`, `src/index.css`, `src/lib/changelog.ts`, `src/components/WhatsNewModal.tsx`, `src/routes/PatchNotes.tsx`, `src/routes/Account.tsx`)**:
  - Replaced the generic `UserCircle2` icon in `ListScreen`'s header with the user's chosen `<Avatar />` (photo, emoji, or palette colour), plus their `display_name` gated by `.desktop-profile-name` (`@media (min-width: 768px) and (min-height: 520px)` so phones in both portrait and landscape show only the avatar while computers show avatar + name).
  - Added `WhatsNewModal` (one-time per version, dismissible via backdrop click, `Escape`, `×`, or *Got it*) and `/patch-notes` linked from Settings (`Account.tsx`).
  - Many-to-many join table ensures two dishes in the same week can share an ingredient (e.g. garlic) while remaining a single row on the main list, and deleting a sub-list cascades only `sublist_items` so items stay safely on the main list.
  - Enforced cross-list integrity via `enforce_sublist_item_integrity()`, `FORBID_SUBLIST_REPARENT`, `FORCE ROW LEVEL SECURITY`, `REPLICA IDENTITY FULL`, `supabase_realtime` publication, `export_my_data()` coverage, migration self-tests, and expanded `supabase/tests/rls.sql` (now asserting all 12 public tables).
- **Client (`src/lib/sublists.ts`, `src/hooks/useSublists.ts`, `src/hooks/useRealtimeItems.ts`, `src/components/SublistSheet.tsx`, `src/components/ItemEditSheet.tsx`, `src/components/ItemRow.tsx`, `src/routes/ListScreen.tsx`)**:
  - Auto-suggests dish emojis from names (`"Taco night"` → `🌮`, `"Carbonara"` → `🍝`, etc.), supports batch comma/line-separated recipe entry, linking existing main-list items, `"Shop again"` (1-tap uncheck for recurring meals), sub-list badges on main-list rows, and Undo restoration of sub-list links on item delete/clear.

### 4. Live Deployment Status (2026-11-26)

- **Database**: Both `20261126000000_sublists_and_fixes.sql` and `20261126010000_fix_sublist_items_upsert_grant.sql` are applied on linked production Supabase (`hysfurwkmedolzzeabdv`), and `supabase/tests/rls.sql` verified `ALL RLS ASSERTIONS PASSED` across all 12 tables.
- **Edge Functions**: `siri` and `notify` are deployed live (`--no-verify-jwt`, authenticated internally).
- **Frontend**: Shipped through `v1.2.1` on `origin/main` (Vercel auto-deploy + `/version.json` live client auto-refresh).

---

## Review: Claude — 2026-12-07 (v1.2.2)

Corrections to the Carbon handoff above, checked against the code and production:

- **Auto-update no longer reloads mid-task.** `appUpdater.ts` was rewritten. There's no 60s polling; checks run when the user arrives (boot, focus, return from background, reconnect). A reload never happens while a text field holds text, a sheet is open (`body.modal-open`) or a mutation is in flight (`registerBusyCheck` in `main.tsx`), hidden or not. When visible it also has to be within 20s of arriving (`online` doesn't count as arriving); otherwise it applies when the page is hidden. `vite:preloadError` reloads at most once a minute. The redundant `SKIP_WAITING` message handler is gone (`sw.ts` already calls `skipWaiting()`).
- **Outbox entries carry an `owner`.** `SIGNED_OUT` no longer clears the outbox: it also fires on involuntary session expiry, which was silently dropping offline writes. Flush only runs when signed in and discards entries owned by a different account. Explicit `signOut()` in `lib/auth.ts` still clears it. `enqueue` now throws if IndexedDB refuses the write, so the mutation rolls back instead of pretending to be saved.
- **`useCreateSublist` is not atomic** — it is three requests. On a part-way failure it now refetches sublists, links and items instead of trusting the rolled-back snapshot. A failed link after a successful item insert in `useAddItem` no longer rolls the saved item out of the cache.
- **The pre-migration `localStorage` fallback was removed.** It wrote sub-lists that never synced. The tables are live (RLS proof passed on production 2026-12-07).
- **The `sublist_items` UPDATE grant (20261126010000) isn't needed by the client.** Every client upsert uses `ignoreDuplicates: true`, i.e. `ON CONFLICT DO NOTHING`, which needs no UPDATE privilege. It's harmless (the integrity trigger forbids changing any column), so it stays.
- **Siri** only calls `notify` when the add succeeded, and keeps the isolate alive with `EdgeRuntime.waitUntil`.
- **One version source:** `PATCH_NOTES[0]` in `src/lib/changelog.ts` (plus `package.json`). A first visit on a device no longer shows the What's New card.
- **Supabase CLI:** `db push` now targets the local stack by default. Use `npx supabase db push --remote --yes`.

## Claude — 2026-12-08 (v1.3.0)

- **Item catalog is shared:** `supabase/functions/_shared/catalog.ts` (imports only its sibling phrase files `catalog-food.ts` and `catalog-shopping.ts` with explicit `.ts` paths; runs under Vite and Deno) is the only place items are recognised. `src/lib/categories.ts` re-exports from it and `tsconfig.app.json` includes the folder. Regression test: `npm run test:catalog`.
- **Search:** `src/lib/search.ts` (`itemMatcher`). Quick views in `ListScreen` (`QuickView`) narrow what's shown, like search; they never change what is counted or cleared.
- **Viewport:** the document never scrolls (`html`/`body` clipped; not fixed since v1.6.2). `src/lib/viewportFit.ts` sizes `#root` to the visual viewport (`--app-height`), shifts it by iOS's keyboard pan (`--app-top`) and sets `html[data-keyboard=open]`. Sheets use `max-h-[calc(var(--app-height,100dvh)-…)]`, never bare `100dvh`. `useKeyboardInset` was removed.
- **Rows:** `ItemRow` locks each gesture to one axis after 10px; the press highlight waits 90ms.
- **Siri:** the add handler strips request phrasing, de-duplicates against the list, restores ticked items and applies `category_rules`. Two-tap setup needs the shared shortcut's iCloud link in `VITE_SIRI_SHORTCUT_URL` (or `FALLBACK_SHORTCUT_URL` in `src/lib/siri.ts`); until then the screen shows the build-once steps.

## Claude — 2026-12-08 (v1.4.0)

- **Screen motion:** import `Link` from `@/components/Link`, not react-router-dom. It runs a view transition itself (the router's `viewTransition` option is dropped by nested `<Routes>`), with direction from `src/lib/navDepth.ts`, and commits with `flushSync` — so `BrowserRouter` must not use `v7_startTransition`. Where view transitions aren't supported, `AppShell` falls back to a short slide by route depth. Browser back/Safari swipe (POP) and screens that already appeared don't animate. Keyframes end at `transform: none` with no fill, or fixed sheets inside the page get the wrong containing block.
- **Sheets:** every sheet uses `useSheet(open, onClose)` from `src/components/sheet.tsx` (exit animation on a timer, drag-to-dismiss from `SheetGrabber` only, input blocked while closing). New sheets should too. No `backdrop-blur` on sheet backdrops.
- **Ticking:** `ItemRow` shows the tick in place for 420ms (`TICK_BEAT_MS`) before calling `onToggle`; a second tap in that window cancels.
- **Lists:** `ref={animateList}` (`src/lib/listMotion.ts`, auto-animate) on item lists; paused while search or a quick view is active.
- **Loading:** `FullPageSpinner` is a screen-shaped skeleton inside `AppShell`.
- **Harness:** `/dev/motion` (DEV only, not in production builds) mounts sheets, rows and the skeleton with fake data, for checking motion without signing in.
- **Patch notes:** tag each highlight with `importance` (3 headline, 2 default, 1 small, 0 replaced later). `WhatsNewModal` shows `changesSince(lastSeenVersion)`: every newer release merged, most important first.
- **Look:** screens open with `ScreenHero` and navigate with `NavGroup`/`NavRow` (coloured `icon-tile`s) from `components/settings.tsx`; gradients use the accent vars so they follow the user's colour. Never use `#hash` links: scroll `#main` instead (the app frame must not scroll). With no keyboard, `#root` is sized from `<html>`, not the visual viewport (iOS standalone reports it a status bar short).
- **Edges:** sheet containers carry `sheet-frame` (padding below the status bar, panel `max-height: 100%`, bottom fade mask). `AppShell` adds `shell-fade` when there's no footer. Installed iPhone apps on iOS 26 can get a layout ~62pt (status bar) shorter than the screen with nothing painted below; sizing `#root` to `screen.height` (v1.5.2) pushed the add bar into that dead strip and was reverted in v1.5.3.

## Claude — 2026-12-08 (v1.6.0)

- **Instant open:** `src/lib/persistCache.ts` saves list-data queries (profile, households, members, lists, items, sublists, sublist-items; never tokens) to `localStorage` per user, restores them in `useAuth` before `status` becomes signed-in, and marks them invalidated so screens refetch. Cleared on `SIGNED_OUT` and account switch.
- **Rows:** swipe right ticks/unticks (`canCheck`), swipe left deletes (`canEdit`).
- **Haptics:** `useHaptic` falls back on iOS to clicking a hidden `<input type=checkbox switch>` label (iOS 18+ plays the system haptic).
- **Tips:** `<Tip id>` from `components/Tip.tsx`, dismissed for good per device (`larder.tip.<id>`).
- **Drags (v1.6.1):** row swipes (`ItemRow` `paint()`) and sheet drags (`useSheet` grabber) write `transform` straight to the element in `requestAnimationFrame`; never put per-move drag positions in React state.
- **Bottom strip, root cause (v1.6.2):** a `position: fixed` `<html>`/`<body>` is held to the small viewport (812 of 874pt) in an installed iPhone app. `html, body` are now static with `overflow: hidden`, and `#root` (still fixed) is sized from `innerHeight`. Never make `html`/`body` fixed again. Confirmed on device (iPhone 17 Pro, iOS 18.7): app height 874, keyboard OK; the temporary `/screen-check` page was removed.

## Claude — 2026-12-10 (v1.7.0, release 1 of 5: "More than groceries")

Approved plan: (1) departments + catalog, (2) real lists + tile grid + templates + household switcher + "open to" setting, (3) item price/for-who/store/link + list budget + household currency, (4) item photos, (5) private lists (drop if it can't be leak-free and simple). One deploy each, migrations additive and shipped before the client.

- **Departments:** 13 non-food categories appended to `CATEGORIES` (names are stored in `items.category`, never rename). `GROCERY_CATEGORIES` / `isGrocery` split the list; `SHOPPING_CATEGORIES` in `lib/categories.ts`. The list shows an "Other shopping" divider and Groceries / Other shopping quick views.
- **Catalog:** first writer wins per phrase, and the longest, then the latest, match wins. Container words that follow a food ("cheese block", "yoghurt pot", "squid rings") must lose to the food, so they get a grocery phrase or aren't listed alone. `npm run test:catalog` has the collision cases (153).
- **Siri:** `stripRequest` also strips "to the <up to 3 words> list". The `siri` function must be redeployed whenever `catalog.ts` changes.

## Claude — 2026-12-10 (v1.8.0, release 2 of 5: "Lists for everything")

- **Lists are still `sublists`.** New nullable `template` column (slug check), existing rows marked `recipe`. Templates live in `src/lib/listTemplates.ts` (ids are stored, never rename); every suggestion is classified in `npm run test:catalog` and must not land in Other. Recipe wording only when the template is `recipe`.
- **Tiles:** `/h/:id/lists` (`ListsHome`, depth 0 in `navDepth`). `components/ListTiles.tsx` has `Tile`/`AddTile`/`TileGrid`/`TileSheet` (CSS `.list-tile*`). `TemplatePicker` and `HouseholdSwitcher` are TileSheets. Navigate from buttons with `useTransitionNavigate()` from `components/Link`.
- **Which list opens:** `ListScreen` is keyed by household (`HouseholdList` in `App.tsx`). It seeds the active list once from `?list=<id|all>`, else `lastListOf(household)` (`lib/lastList.ts`), then keeps it in state (no router churn) and strips `?list`/`?new` from the URL. `?new=<template>` opens the create sheet; cancelling it goes back to the tiles. Preference `openOnLists` makes `HouseholdGate` and the switcher land on the tiles.
- **Siri named lists:** `requestedList()` / `matchListName()` in `catalog.ts` (tested). The item always goes on the main list; if the name matches exactly one list it is linked there too (already-there items get linked, not refused). No match → main list, and Siri says so. Lists are never created by voice.
- **RLS proof run:** copy `supabase/tests/rls.sql` to a `20261299000000_TEMP_rls.sql` migration, `db push --remote --yes`, delete it, then `migration repair --status reverted 20261299000000 --remote --yes`. A clean push means every assertion passed (each raises on failure).

## Claude — 2026-12-10 (v1.9.0, release 3 of 5: "Prices, budgets and who it's for")

- **Columns:** `items.price` (numeric, whole line), `for_whom`, `store`, `link` (http/https only, checked in SQL and by `normaliseLink`); `sublists.budget`; `households.currency` (ISO 4217, null = `guessCurrency()` from the device region). All nullable; old clients never send them.
- **Households:** the browser may only UPDATE `name` and `currency` (column grant). `join_code` changes only through `regenerate_join_code`.
- **Money:** `src/lib/money.ts` (`parseMoney` takes "12,50" / "$1,299.00"; `formatMoney` uses the device locale). `ItemEdits` detail fields are optional: left out = unchanged.
- **Views:** store and person chips are dynamic quick views (`store:<key>`, `for:<key>`). Gift lists are filtered by person rather than regrouped.
- **Sheets reset on identity, not on every render:** `ItemEditSheet` resets when `item.id` changes and `SublistSheet` on open/target change. Parents pass fresh Sets every render; resetting on those wiped typing during realtime updates.

## Claude — 2026-12-10 (v1.10.0, release 4 of 5: "Photos on items")

- **Storage:** private bucket `item-photos` (JPEG only, 1 MB). Object path `<list_id>/<item_id>_<uuid>.jpg`; `public.item_photo_list(name)` returns the list id or null (never raises) and the policies gate read on `can_access_list` and insert/delete on `can_edit_list`. No UPDATE policy: photos are never overwritten (fresh uuid per upload, cached for a year).
- **Pointer:** `items.photo_path` must start with the row's own `<list_id>/<id>_` (check constraint). It is never part of the item sheet's Save patch; photo changes are their own mutations (`hooks/useItemPhotos.ts`) and need a connection (not queued).
- **Reading:** signed URLs only, batched per tick (`signPhoto` in `lib/itemPhotos.ts`), kept in memory under `['photo-url', path]` (not persisted: bearer tokens). DEV harness paths start with `dev:`.
- **Cleanup:** replace/remove deletes the old object after the pointer changes. Deleting an item keeps the photo so Undo works; `usePhotoSweep` (editors, once a day per list, only after a fresh items fetch, skipped at 1000+ items) removes objects nothing points at that are over a day old. SQL cannot delete storage objects, so photos of deleted households/accounts are unreachable but not removed.
- **R5 note:** photo read is list-scoped, so any household member can sign any photo in the list. Private items must not get photos (or need a per-user prefix).

## Claude — 2026-12-10 (v1.11.0, release 5 of 5: "Only me" lists)

- **Model:** `sublists.private_to` and `items.private_to` (uuid, cascade on user delete). Set in the INSERT, only to yourself (`sees_private` in the WITH CHECK). Never shared→private (`guard_private_to`, sentinel `PRIVATE_IMMUTABLE`); sharing a list (`private_to = null`) shares its private items in the same statement (`share_private_sublist_items`). A private item sits only on its owner's private lists (`SUBLIST_ITEM_PRIVATE_MISMATCH`); shared items may go on private lists.
- **Gates:** every items/sublists/sublist_items policy carries `sees_private` / `sees_private_list` / `can_see_sublist` (migration self-test checks). Private LISTS (and their links) also need the request header `x-larder-client >= 2`, which `lib/supabase.ts` sends: an old bundle on the owner's other phone can't see them, so it can't add to them as shared items. Reading, changing and deleting private ITEMS needs the header too (20261214): an old bundle could otherwise re-insert one shared on Undo or teach its name to the aisle rules. Realtime has no headers, so private lists and items reach the owner's other devices on refetch (`reconcile` on visible), not live.
- **Bypasses closed:** `record_purchase` skips private items (Buy again), `export_my_data` filters other people's private rows, Siri narrows every read with `visibleTo(token.user_id)`, makes items added to the owner's private list private and skips `notify`; the client skips `notifyHouseholdAdd` and aisle-rule learning (`category_rules` are household-wide) for private items. No photos on private items (check constraint; photo read is list-wide and another editor's sweep can't see the item).
- **Client:** `NewItemDraft.private`, `NewSublistInput.private`; `fitsList()` in ListScreen keeps private items from matching/linking on shared lists; `useRestoreItems` restores `private_to` (Undo must not un-private). `useShareSublist` is online-only.
- **Proof:** rls.sql uses Cara promoted to member (same household) plus a header-less pass for the owner; a mutation run confirmed the block executes.

## Claude — 2026-12-13 (v1.12.0)

- **Catalog extension files:** `catalog-food.ts` (`MORE_FOOD`) and `catalog-shopping.ts` (`MORE_SHOPPING`) are merged into the index AFTER the main `CATALOG`, so the main list's placements always win; they only add phrases (18,401 phrases total, was 2,428). Single words from them in `AMBIGUOUS_ALONE` are ignored ("green", "bell", "power"…) and never typo-corrected; `NEVER_CORRECT` filler words ("thing", "misc") aren't either. Typo allowance starts at 5 letters. Joined words compete with normal matches ("kids tooth brush" = toothbrush); split words ("dishsoap") are tried only on a total miss. "Frozen" only moves food (and unknowns) to Frozen. Bulk cases live in `scripts/catalog-cases/*.json` (picked up by `npm run test:catalog`, 1911 cases). Redeploy `siri` after any catalog change.
- **Re-sort (admin+, capability `resortItems`, UI gate only — members can already change categories):** `components/Resort.tsx`. `planResort` / `ruleDisagreements` / `matchRule` in `lib/categories.ts`. Plans only once rules AND a fresh items fetch have loaded (cache-restored items would make every correction look wrong). Never moves anything into Other. `useMoveItemCategories` writes only `category`, grouped per (old value, new value), guarded by `.eq('category', old)` so concurrent edits win; online only; Undo reverses moves and re-saves forgotten rules. Replaces the old Aisles "misfiled" card.
- **Tour:** `components/Tour.tsx`. Steps spotlight `[data-tour=…]` elements (add, pills, tiles, find, household, household-settings, account) and skip ones not on screen; the practice step uses the real `ItemRow` on fake items. Offer once per account per device (`tour.offered.<uid>`), only after What's New is dismissed (`WHATS_NEW_CLOSED_EVENT`) and no sheet is open; new accounts (< 3 days) get welcome wording. Settings → Take the tour links to `/h/<id>?tour=1`. Targets are scrolled into view instantly (smooth scrolling measured the spotlight mid-scroll).
- **Switch:** `Switch` in `components/settings.tsx` + `.switch*` CSS: a 51x31 track inside the 44px tap target (the old one stretched the track to 44px).
- **`useOnline`** lives in `hooks/useOnline.ts`.
- **Catalog cost:** the index is built lazily on first `classify` (`lex()`), and Vite puts the catalog files in their own `catalog-*.js` chunk (`manualChunks` in `vite.config.ts`, ~93 KB gzip) so app updates don't re-download it. A word the catalog uses anywhere (`vocab`) is never typo-corrected; guard cases in `scripts/catalog-cases/guards.json`.
