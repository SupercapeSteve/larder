-- ═══════════════════════════════════════════════════════════════════════════
--  LARDER — "Only me" items also need an up-to-date app
--
--  20261213 hid private LISTS from app copies that don't send
--  x-larder-client >= 2, but not private ITEMS. An old copy on the owner's
--  other phone could still see a private item and, not knowing it was
--  private, re-insert it shared on Undo or teach its name to the household's
--  aisle rules. Reading, changing and deleting private items now needs the new
--  app too. Creating stays on sees_private (old copies never send private_to).
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists items_select_member on public.items;
create policy items_select_member on public.items
  for select to authenticated
  using (public.can_access_list(list_id) and public.sees_private_list(private_to));

drop policy if exists items_update_member on public.items;
create policy items_update_member on public.items
  for update to authenticated
  using (public.can_edit_list(list_id) and public.sees_private_list(private_to))
  with check (public.can_edit_list(list_id) and public.sees_private(private_to));

drop policy if exists items_delete_member on public.items;
create policy items_delete_member on public.items
  for delete to authenticated
  using (public.can_edit_list(list_id) and public.sees_private_list(private_to));

do $$
declare
  missing text;
begin
  select string_agg(policyname, ', ') into missing
  from pg_policies
  where schemaname = 'public' and tablename = 'items'
    and policyname in ('items_select_member', 'items_update_member', 'items_delete_member')
    and coalesce(qual, '') not like '%sees_private_list%';
  if missing is not null then raise exception 'FAIL: item policies not gated on the new app: %', missing; end if;
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'items'
        and policyname in ('items_select_member', 'items_update_member', 'items_delete_member')) <> 3 then
    raise exception 'FAIL: an item policy is missing';
  end if;
  raise notice 'PASS  private items need an up-to-date app to read, change or delete';
end;
$$;
