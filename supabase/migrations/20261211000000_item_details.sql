-- ═══════════════════════════════════════════════════════════════════════════
--  LARDER — item details, list budgets, household currency (v1.9.0)
--
--  items:      price (what the whole line costs), for_whom, store, link
--  sublists:   budget
--  households: currency (ISO 4217; null = guess from the device)
--
--  Additive and nullable: older app versions neither send nor select these,
--  so they keep working and leave them untouched.
--
--  Also narrows what the browser may change on a household to its name and
--  currency. Until now an admin could PATCH join_code or created_by directly;
--  the invite code already has its own owner-checked RPC.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.items
  add column if not exists price numeric(12, 2)
    check (price is null or (price >= 0 and price < 1000000000)),
  add column if not exists for_whom text
    check (for_whom is null or char_length(btrim(for_whom)) between 1 and 60),
  add column if not exists store text
    check (store is null or char_length(btrim(store)) between 1 and 60),
  -- Web links only: never javascript:, data: or anything a tap could run.
  add column if not exists link text
    check (link is null or (char_length(link) <= 500 and link ~* '^https?://[^[:space:]<>"]+$'));

alter table public.sublists
  add column if not exists budget numeric(12, 2)
    check (budget is null or (budget >= 0 and budget < 1000000000));

alter table public.households
  add column if not exists currency text
    check (currency is null or currency ~ '^[A-Z]{3}$');

revoke update on public.households from authenticated;
grant update (name, currency) on public.households to authenticated;

-- ── Export includes everything new ─────────────────────────────────────────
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
            'store', i.store, 'link', i.link,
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
  missing text;
begin
  select string_agg(want, ', ') into missing
  from (values ('items', 'price'), ('items', 'for_whom'), ('items', 'store'), ('items', 'link'),
               ('sublists', 'budget'), ('households', 'currency')) as w(tbl, want)
  where not exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = w.tbl and c.column_name = w.want
  );
  if missing is not null then raise exception 'FAIL: missing columns: %', missing; end if;

  if has_column_privilege('authenticated', 'public.households', 'join_code', 'UPDATE')
     or has_column_privilege('authenticated', 'public.households', 'created_by', 'UPDATE') then
    raise exception 'FAIL: browser can still change join_code or created_by';
  end if;
  if not has_column_privilege('authenticated', 'public.households', 'name', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.households', 'currency', 'UPDATE') then
    raise exception 'FAIL: browser cannot rename a household or set its currency';
  end if;

  -- The link check must refuse script URLs and accept ordinary ones.
  if 'javascript:alert(1)' ~* '^https?://[^[:space:]<>"]+$' then
    raise exception 'FAIL: link check accepts javascript: URLs';
  end if;
  if not ('https://www.kmart.com.au/product/kettle-123?colour=white' ~* '^https?://[^[:space:]<>"]+$') then
    raise exception 'FAIL: link check refuses an ordinary product URL';
  end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'export_my_data'
      and pg_get_functiondef(p.oid) like '%''budget''%'
      and p.proconfig @> array['search_path=""']
  ) then
    raise exception 'FAIL: export_my_data does not include the new fields or lost its search_path pin';
  end if;

  raise notice 'PASS  item details, list budgets, household currency; household updates narrowed';
end;
$$;
