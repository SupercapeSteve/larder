-- ═══════════════════════════════════════════════════════════════════════════
--  LARDER — "Only me" lists (release 5 of "More than groceries")
--
--  A list can be made private when it is created. It and everything added to
--  it are seen only by the person who made it: presents, surprises.
--
--  Rules, each enforced here rather than trusted from the app:
--    * private_to is set in the INSERT, only ever to yourself.
--    * Private never comes back: a shared row can't become private (others
--      have already seen it). A private list CAN be shared later, and sharing
--      it shares the private items on it in the same statement.
--    * A private item sits only on its owner's private lists; shared items may
--      go on a private list too.
--    * Private items never feed the household's Buy again history, never get
--      photos (photo access is list-wide), and are left out of other people's
--      export. Siri filters by the token owner (service role bypasses RLS).
--    * Private LISTS are only visible to an app new enough to know about them
--      (request header x-larder-client >= 2). An old copy of the app on the
--      owner's other phone would otherwise show the list as an ordinary one
--      and add to it as shared items. Old copies simply don't see it.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.items
  add column if not exists private_to uuid references auth.users(id) on delete cascade;
alter table public.sublists
  add column if not exists private_to uuid references auth.users(id) on delete cascade;

create index if not exists items_private_to_idx on public.items(private_to) where private_to is not null;
create index if not exists sublists_private_to_idx on public.sublists(private_to) where private_to is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'items_private_no_photo_check') then
    alter table public.items
      add constraint items_private_no_photo_check check (private_to is null or photo_path is null);
  end if;
end;
$$;

-- ── Helpers ────────────────────────────────────────────────────────────────
-- Shared, or mine.
create or replace function public.sees_private(owner uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select owner is null or owner = (select auth.uid());
$$;

-- Shared, or mine and asked for by a client that understands private lists.
create or replace function public.sees_private_list(owner uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select owner is null or (
    owner = (select auth.uid())
    and coalesce(
      (select case when v ~ '^[0-9]{1,6}$' then v::int >= 2 else false end
       from (select nullif(current_setting('request.headers', true), '')::json ->> 'x-larder-client' as v) h),
      false)
  );
$$;

-- Links follow their list.
create or replace function public.can_see_sublist(sid uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.sublists s
    where s.id = sid and public.sees_private_list(s.private_to)
  );
$$;

revoke all on function public.sees_private(uuid) from public, anon;
revoke all on function public.sees_private_list(uuid) from public, anon;
revoke all on function public.can_see_sublist(uuid) from public, anon;
grant execute on function public.sees_private(uuid) to authenticated;
grant execute on function public.sees_private_list(uuid) to authenticated;
grant execute on function public.can_see_sublist(uuid) to authenticated;

-- ── items ──────────────────────────────────────────────────────────────────
drop policy if exists items_select_member on public.items;
create policy items_select_member on public.items
  for select to authenticated
  using (public.can_access_list(list_id) and public.sees_private(private_to));

drop policy if exists items_insert_member on public.items;
create policy items_insert_member on public.items
  for insert to authenticated
  with check (public.can_edit_list(list_id) and public.sees_private(private_to));

drop policy if exists items_update_member on public.items;
create policy items_update_member on public.items
  for update to authenticated
  using (public.can_edit_list(list_id) and public.sees_private(private_to))
  with check (public.can_edit_list(list_id) and public.sees_private(private_to));

drop policy if exists items_delete_member on public.items;
create policy items_delete_member on public.items
  for delete to authenticated
  using (public.can_edit_list(list_id) and public.sees_private(private_to));

-- ── sublists ───────────────────────────────────────────────────────────────
drop policy if exists sublists_select_member on public.sublists;
create policy sublists_select_member on public.sublists
  for select to authenticated
  using (public.can_access_list(list_id) and public.sees_private_list(private_to));

drop policy if exists sublists_insert_editor on public.sublists;
create policy sublists_insert_editor on public.sublists
  for insert to authenticated
  with check (public.can_edit_list(list_id) and public.sees_private(private_to));

drop policy if exists sublists_update_editor on public.sublists;
create policy sublists_update_editor on public.sublists
  for update to authenticated
  using (public.can_edit_list(list_id) and public.sees_private_list(private_to))
  with check (public.can_edit_list(list_id) and public.sees_private(private_to));

drop policy if exists sublists_delete_editor on public.sublists;
create policy sublists_delete_editor on public.sublists
  for delete to authenticated
  using (public.can_edit_list(list_id) and public.sees_private_list(private_to));

-- ── sublist_items ──────────────────────────────────────────────────────────
drop policy if exists sublist_items_select_member on public.sublist_items;
create policy sublist_items_select_member on public.sublist_items
  for select to authenticated
  using (public.can_access_list(list_id) and public.can_see_sublist(sublist_id));

drop policy if exists sublist_items_insert_editor on public.sublist_items;
create policy sublist_items_insert_editor on public.sublist_items
  for insert to authenticated
  with check (public.can_edit_list(list_id) and public.can_see_sublist(sublist_id));

drop policy if exists sublist_items_update_editor on public.sublist_items;
create policy sublist_items_update_editor on public.sublist_items
  for update to authenticated
  using (public.can_edit_list(list_id) and public.can_see_sublist(sublist_id))
  with check (public.can_edit_list(list_id) and public.can_see_sublist(sublist_id));

drop policy if exists sublist_items_delete_editor on public.sublist_items;
create policy sublist_items_delete_editor on public.sublist_items
  for delete to authenticated
  using (public.can_edit_list(list_id) and public.can_see_sublist(sublist_id));

-- ── Private never comes back; sharing a list shares what's on it ───────────
create or replace function public.guard_private_to()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.private_to is not null and new.private_to is distinct from old.private_to then
    raise exception 'PRIVATE_IMMUTABLE';
  end if;
  return new;
end;
$$;

drop trigger if exists items_guard_private on public.items;
create trigger items_guard_private
  before update of private_to on public.items
  for each row execute function public.guard_private_to();

drop trigger if exists sublists_guard_private on public.sublists;
create trigger sublists_guard_private
  before update of private_to on public.sublists
  for each row execute function public.guard_private_to();

-- Definer: runs for the owner (RLS let them update the list), and must reach
-- every private item of theirs on it.
create or replace function public.share_private_sublist_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.private_to is not null and new.private_to is null then
    update public.items i
       set private_to = null
     where i.private_to = old.private_to
       and i.id in (select si.item_id from public.sublist_items si where si.sublist_id = new.id);
  end if;
  return null;
end;
$$;

revoke all on function public.share_private_sublist_items() from public, anon, authenticated;
revoke all on function public.guard_private_to() from public, anon, authenticated;

drop trigger if exists sublists_share_items on public.sublists;
create trigger sublists_share_items
  after update of private_to on public.sublists
  for each row execute function public.share_private_sublist_items();

-- ── Links: a private item only on its owner's private lists ───────────────
create or replace function public.enforce_sublist_item_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sublist_list  uuid;
  item_list     uuid;
  sublist_owner uuid;
  item_owner    uuid;
begin
  if tg_op = 'UPDATE' then
    if new.sublist_id is distinct from old.sublist_id
       or new.item_id is distinct from old.item_id
       or new.list_id is distinct from old.list_id then
      raise exception 'SUBLIST_ITEM_IMMUTABLE';
    end if;
    return new;
  end if;

  select s.list_id, s.private_to into sublist_list, sublist_owner from public.sublists s where s.id = new.sublist_id;
  select i.list_id, i.private_to into item_list, item_owner       from public.items i    where i.id = new.item_id;

  if sublist_list is null or item_list is null then
    raise exception 'SUBLIST_ITEM_NOT_FOUND';
  end if;

  if sublist_list <> new.list_id or item_list <> new.list_id then
    raise exception 'SUBLIST_ITEM_LIST_MISMATCH';
  end if;

  -- A private item only ever sits on its owner's private lists. Shared items
  -- may go on a private list (that link is itself private).
  if item_owner is not null and item_owner is distinct from sublist_owner then
    raise exception 'SUBLIST_ITEM_PRIVATE_MISMATCH';
  end if;

  return new;
end;
$$;

-- ── Buy again never learns private items ──────────────────────────────────
create or replace function public.record_purchase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hid uuid;
  key text;
begin
  -- Only on the false → true transition. An edit to a already-checked item
  -- must not inflate the count.
  if tg_op = 'UPDATE' and not (new.checked and not old.checked) then
    return null;
  end if;
  if tg_op = 'INSERT' and not new.checked then
    return null;
  end if;

  -- Private items never reach the household-wide history (Buy again).
  if new.private_to is not null then return null; end if;

  key := lower(trim(new.name));
  if key = '' then return null; end if;

  select l.household_id into hid from public.lists l where l.id = new.list_id;
  if hid is null then return null; end if;

  insert into public.purchase_history (household_id, name_key, name, category, quantity, times_bought, last_bought_at)
  values (hid, key, new.name, new.category, new.quantity, 1, now())
  on conflict (household_id, name_key) do update
  set times_bought   = public.purchase_history.times_bought + 1,
      last_bought_at = now(),
      name           = excluded.name,
      category       = coalesce(excluded.category, public.purchase_history.category),
      quantity       = excluded.quantity;

  return null;
end;
$$;

-- ── Export: other people's private things are left out ────────────────────
create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  out jsonb;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = uid),
    'households', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', h.name,
        'currency', h.currency,
        'role', m.role,
        'joined_at', m.joined_at,
        'items', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'name', i.name, 'quantity', i.quantity, 'category', i.category,
            'note', i.note, 'price', i.price, 'for_whom', i.for_whom,
            'store', i.store, 'link', i.link, 'photo_path', i.photo_path,
            'only_me', i.private_to is not null,
            'checked', i.checked, 'created_at', i.created_at
          )), '[]'::jsonb)
          from public.items i
          join public.lists l on l.id = i.list_id
          where l.household_id = h.id
            and (i.private_to is null or i.private_to = uid)
        ),
        'sublists', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'name', s.name,
            'emoji', s.emoji,
            'note', s.note,
            'template', s.template,
            'budget', s.budget,
            'only_me', s.private_to is not null,
            'created_at', s.created_at,
            'items', (
              select coalesce(jsonb_agg(i.name), '[]'::jsonb)
              from public.sublist_items si
              join public.items i on i.id = si.item_id
              where si.sublist_id = s.id
                and (i.private_to is null or i.private_to = uid)
            )
          )), '[]'::jsonb)
          from public.sublists s
          join public.lists l on l.id = s.list_id
          where l.household_id = h.id
            and (s.private_to is null or s.private_to = uid)
        ),
        'history', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'name', ph.name, 'times_bought', ph.times_bought, 'last_bought_at', ph.last_bought_at
          )), '[]'::jsonb)
          from public.purchase_history ph where ph.household_id = h.id
        )
      )), '[]'::jsonb)
      from public.household_members m
      join public.households h on h.id = m.household_id
      where m.user_id = uid
    ),
    'siri_tokens', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'label', t.label, 'created_at', t.created_at, 'last_used_at', t.last_used_at
      )), '[]'::jsonb)
      from public.api_tokens t where t.user_id = uid
    )
  ) into out;

  return out;
end;
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- ── Self-test ──────────────────────────────────────────────────────────────
do $$
declare
  missing text;
begin
  select string_agg(w.tbl || '.private_to', ', ') into missing
  from (values ('items'), ('sublists')) as w(tbl)
  where not exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = w.tbl and c.column_name = 'private_to'
  );
  if missing is not null then raise exception 'FAIL: missing %', missing; end if;

  select string_agg(policyname, ', ') into missing
  from pg_policies
  where schemaname = 'public'
    and tablename in ('items', 'sublists', 'sublist_items')
    and coalesce(qual, '') || coalesce(with_check, '') not similar to '%(sees_private|can_see_sublist)%';
  if missing is not null then raise exception 'FAIL: policies without the privacy gate: %', missing; end if;

  if public.sees_private_list(gen_random_uuid()) then
    raise exception 'FAIL: a private list is visible without a signed-in owner and a new client';
  end if;
  if not public.sees_private(null) or not public.sees_private_list(null) then
    raise exception 'FAIL: shared rows are not visible';
  end if;

  if not exists (select 1 from pg_proc where proname = 'record_purchase'
                 and pg_get_functiondef(oid) like '%private_to is not null%') then
    raise exception 'FAIL: record_purchase still records private items';
  end if;
  if not exists (select 1 from pg_proc where proname = 'enforce_sublist_item_integrity'
                 and pg_get_functiondef(oid) like '%SUBLIST_ITEM_PRIVATE_MISMATCH%') then
    raise exception 'FAIL: link integrity does not check privacy';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
                 where ns.nspname = 'public' and p.proname = 'export_my_data'
                   and pg_get_functiondef(p.oid) like '%i.private_to = uid%'
                   and p.proconfig @> array['search_path=""']) then
    raise exception 'FAIL: export_my_data does not filter private items';
  end if;

  raise notice 'PASS  only-me lists: columns, gated policies, immutability, history, links, export';
end;
$$;
