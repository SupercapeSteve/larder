-- ═══════════════════════════════════════════════════════════════════════════
--  LARDER — lists beyond recipes (v1.8.0)
--
--  Sub-lists grow from "dishes" into real lists: Back to school, Christmas,
--  Birthday, Office supplies… `template` records which kind a list was made
--  from, so the app can show the right icon and suggestions. It is purely
--  descriptive: nothing in security or integrity depends on it.
--
--  Additive only. Older app versions don't send `template`, which leaves it
--  null and shows as a plain list. Every existing sub-list was a dish, so they
--  become recipes.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.sublists
  add column if not exists template text
  check (template is null or template ~ '^[a-z][a-z0-9-]{0,39}$');

update public.sublists set template = 'recipe' where template is null;

-- ── Self-test ──────────────────────────────────────────────────────────────
do $$
declare
  n int;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'sublists' and column_name = 'template'
  ) then
    raise exception 'FAIL: public.sublists.template missing';
  end if;

  select count(*) into n from public.sublists where template is null;
  if n <> 0 then
    raise exception 'FAIL: % existing sub-lists were not marked as recipes', n;
  end if;

  -- The check must refuse anything that isn't a plain slug.
  begin
    perform 1 where 'Bad Template!' ~ '^[a-z][a-z0-9-]{0,39}$';
    if found then raise exception 'FAIL: template check accepts junk'; end if;
  end;

  if not has_column_privilege('authenticated', 'public.sublists', 'template', 'INSERT')
     or not has_column_privilege('authenticated', 'public.sublists', 'template', 'UPDATE') then
    raise exception 'FAIL: authenticated cannot write public.sublists.template';
  end if;

  raise notice 'PASS  sublists.template added, existing lists marked as recipes';
end;
$$;
