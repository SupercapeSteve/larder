-- ═══════════════════════════════════════════════════════════════════════════
--  LARDER — item photos (release 4 of "More than groceries")
--
--  A photo is one JPEG per item in a PRIVATE bucket. Unlike avatars, item
--  photos can show gifts and things bought for someone, so they are never
--  public: the browser reads them through short-lived signed URLs.
--
--  Object path: <list_id>/<item_id>_<uuid>.jpg
--    * The first folder is the list, so storage policies reuse the same
--      can_access_list / can_edit_list gates as the items themselves.
--    * Every photo of a list sits under one prefix, so an editor can list it
--      and sweep photos that no item points at any more (SQL cannot delete
--      storage objects; the blob would be orphaned anyway).
--    * A fresh uuid per upload keeps paths immutable, so they cache forever.
--
--  items.photo_path must point inside the item's own folder (check below), so
--  a row can never be aimed at another list's photo.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.items
  add column if not exists photo_path text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'items_photo_path_check') then
    alter table public.items
      add constraint items_photo_path_check
      check (
        photo_path is null
        or (
          photo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
          and starts_with(photo_path, list_id::text || '/' || id::text || '_')
        )
      );
  end if;
end;
$$;

-- The list a photo object belongs to, or null for anything not shaped like a
-- photo path. Never raises, so a junk object name is simply refused by the
-- policies below instead of erroring the whole request.
create or replace function public.item_photo_list(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
    return split_part(object_name, '/', 1)::uuid;
  end if;
  return null;
end;
$$;

revoke all on function public.item_photo_list(text) from public, anon;
grant execute on function public.item_photo_list(text) to authenticated;

-- ── Bucket ─────────────────────────────────────────────────────────────────
-- Private, JPEG only, 1 MB ceiling (the client sends ~100–300 KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update
set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- ── Storage policies ───────────────────────────────────────────────────────
-- Read (and list, and sign) for anyone in the household; add and remove for
-- everyone but viewers. No UPDATE policy: photos are never overwritten.
drop policy if exists "item photos readable by household" on storage.objects;
create policy "item photos readable by household"
  on storage.objects for select to authenticated
  using (bucket_id = 'item-photos' and public.can_access_list(public.item_photo_list(name)));

drop policy if exists "item photos added by editors" on storage.objects;
create policy "item photos added by editors"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'item-photos' and public.can_edit_list(public.item_photo_list(name)));

drop policy if exists "item photos removed by editors" on storage.objects;
create policy "item photos removed by editors"
  on storage.objects for delete to authenticated
  using (bucket_id = 'item-photos' and public.can_edit_list(public.item_photo_list(name)));

-- ── Export includes the photo pointer ──────────────────────────────────────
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
            'checked', i.checked, 'created_at', i.created_at
          )), '[]'::jsonb)
          from public.items i
          join public.lists l on l.id = i.list_id
          where l.household_id = h.id
        ),
        'sublists', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'name', s.name,
            'emoji', s.emoji,
            'note', s.note,
            'template', s.template,
            'budget', s.budget,
            'created_at', s.created_at,
            'items', (
              select coalesce(jsonb_agg(i.name), '[]'::jsonb)
              from public.sublist_items si
              join public.items i on i.id = si.item_id
              where si.sublist_id = s.id
            )
          )), '[]'::jsonb)
          from public.sublists s
          join public.lists l on l.id = s.list_id
          where l.household_id = h.id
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
  n int;
  ok_name text := '00000000-0000-4000-a000-000000000001/00000000-0000-4000-a000-000000000002_00000000-0000-4000-a000-000000000003.jpg';
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'items' and column_name = 'photo_path') then
    raise exception 'FAIL: items.photo_path missing';
  end if;

  if not exists (select 1 from storage.buckets where id = 'item-photos' and not public) then
    raise exception 'FAIL: item-photos bucket is missing or public';
  end if;

  select count(*) into n from pg_policies
  where schemaname = 'storage' and tablename = 'objects' and policyname like 'item photos %';
  if n <> 3 then raise exception 'FAIL: expected 3 item photo policies, found %', n; end if;

  if public.item_photo_list(ok_name) is distinct from '00000000-0000-4000-a000-000000000001'::uuid then
    raise exception 'FAIL: item_photo_list did not read the list id';
  end if;
  if public.item_photo_list('not-a-uuid/x.jpg') is not null
     or public.item_photo_list('../' || ok_name) is not null
     or public.item_photo_list(replace(ok_name, '.jpg', '.png')) is not null
     or public.item_photo_list(null) is not null then
    raise exception 'FAIL: item_photo_list accepted a malformed path';
  end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname = 'export_my_data'
      and pg_get_functiondef(p.oid) like '%''photo_path''%'
      and p.proconfig @> array['search_path=""']
  ) then
    raise exception 'FAIL: export_my_data lost photo_path or its search_path pin';
  end if;

  raise notice 'PASS  item photos: private bucket, list-scoped policies, path helper, export';
end;
$$;
