-- Test department (owner's request, 22.12.2026). profiles.test_mode puts an account into the separate department 'test':
-- it sees and changes only that department, reads the shared species and nothing else. Real departments never see it.
-- profiles.departments keeps the account's real access, it comes back when the mode is switched off.
-- Only the admin-users Edge Function changes test_mode (admins only).
begin;
alter table public.profiles add column if not exists test_mode boolean not null default false;

create or replace function app.in_test() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.test_mode from public.profiles p where p.id = (select auth.uid())), false)
$$;
revoke all on function app.in_test() from public, anon;
grant execute on function app.in_test() to authenticated;

create or replace function app.active_departments() returns text[] language sql stable security definer set search_path = '' as $$
  select case when app.in_test() then array(select 'test'::text from public.profiles p where p.id = (select auth.uid()) and p.active)
  else array(select distinct d from public.profiles p cross join lateral unnest(p.departments) d
    left join public.department_preferences pref on pref.user_id=p.id
    where p.id=(select auth.uid()) and p.active and (cardinality(p.departments)=1 or not(d=any(coalesce(pref.muted,'{}'))))) end
$$;

-- 'test' is a department of the data only: never of profiles.departments, department_preferences, report_subs or change_log
do $$ declare t text; begin
  foreach t in array array['collection','enclosures','records','drugs','photos'] loop
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_department_check');
    execute format('alter table public.%I add constraint %I check (department in (''ptaszarnia'',''cites'',''test''))', t, t || '_department_check');
  end loop;
end $$;

-- a test card may carry the name of a real one: names are unique within the test department and, as before, across the real ones
create unique index if not exists collection_name_real on public.collection (lower(btrim(name))) where department <> 'test';
create unique index if not exists collection_name_test on public.collection (lower(btrim(name))) where department = 'test';
create unique index if not exists enclosures_name_real on public.enclosures (lower(btrim(name))) where department <> 'test';
create unique index if not exists enclosures_name_test on public.enclosures (lower(btrim(name))) where department = 'test';
drop index if exists public.collection_name_uniq;
drop index if exists public.enclosures_name_key;

-- private notes and reminder subscriptions belong to the mode they were made in
alter table public.my_notes add column if not exists test boolean not null default false;
alter table public.my_notes alter column test set default app.in_test();
alter table public.notify_subs add column if not exists test boolean not null default false;
alter table public.notify_subs alter column test set default app.in_test();

do $$ declare t text; c text; begin
  -- own rows of the current mode only
  foreach t in array array['my_notes','notify_subs'] loop
    execute format('drop policy if exists test_scope on public.%I', t);
    execute format('create policy test_scope on public.%I as restrictive for all to authenticated using (test = (select app.in_test())) with check (test = (select app.in_test()))', t);
  end loop;
  -- closed in the test mode, admins included
  foreach t in array array['account_passwords','report_subs','feedback_tasks','feedback_comments','feedback_watches','birds','bird_events'] loop
    execute format('drop policy if exists test_closed on public.%I', t);
    execute format('create policy test_closed on public.%I as restrictive for all to authenticated using (not (select app.in_test())) with check (not (select app.in_test()))', t);
  end loop;
  -- read only in the test mode
  foreach t in array array['species','app_settings','notify_pause','department_preferences'] loop
    foreach c in array array['insert','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'test_read_only_' || c, t);
      execute format('create policy %I on public.%I as restrictive for %s to authenticated %s', 'test_read_only_' || c, t, c,
        case when c = 'insert' then 'with check (not (select app.in_test()))' else 'using (not (select app.in_test()))' end);
    end loop;
  end loop;
  -- species photos (department is null) can be looked at, not changed
  foreach c in array array['insert','update','delete'] loop
    execute format('drop policy if exists %I on public.photos', 'test_own_' || c);
    execute format('create policy %I on public.photos as restrictive for %s to authenticated %s', 'test_own_' || c, c,
      case when c = 'insert' then 'with check (not (select app.in_test()) or department = ''test'')' else 'using (not (select app.in_test()) or department = ''test'')' end);
  end loop;
end $$;
drop policy if exists test_media_delete on storage.objects;
create policy test_media_delete on storage.objects as restrictive for delete to authenticated using (
  not (select app.in_test()) or (bucket_id = 'journal-photos' and exists (
    select 1 from public.photos p where p.department = 'test' and p.path = regexp_replace(objects.name, '_t\.jpg$', '.jpg'))));

-- a tester sees no colleagues: only the accounts that are in the test mode too
drop policy if exists profile_department on public.profiles;
create policy profile_department on public.profiles as restrictive for select to authenticated using (
  id = (select auth.uid()) or case when (select app.in_test()) then test_mode
    else (select app.is_admin()) or departments && (select app.active_departments()) end);

-- reminders go only to accounts of the same mode
drop policy if exists test_recipient on public.notify_subs;
create policy test_recipient on public.notify_subs as restrictive for insert to authenticated with check (
  user_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = notify_subs.user_id and p.test_mode = (select app.in_test())));

-- functions: patched from their live text, so nothing else in them changes
do $$
declare def text; f record; n int;
begin
  -- the change log: no test data, no switching of the mode
  def := pg_get_functiondef('app.log_change()'::regprocedure);
  if strpos(def, 'in_test_department') = 0 then
    if strpos(def, 'if pg_trigger_depth() > 1 then return null; end if;') = 0 or strpos(def, '''created_at'', ''created_by'')') = 0 then raise exception 'Unexpected log_change'; end if;
    def := replace(def, 'if pg_trigger_depth() > 1 then return null; end if;', 'if pg_trigger_depth() > 1 then return null; end if;' || E'\n  if r ->> ''department'' = ''test'' then return null; end if; -- in_test_department');
    def := replace(def, '''created_at'', ''created_by'')', '''created_at'', ''created_by'', ''test_mode'')');
    execute def;
  end if;
  -- links by name: look only on the row's side (test or real)
  def := pg_get_functiondef('app.assign_department()'::regprocedure);
  if strpos(def, 'is_test') = 0 then
    n := (length(def) - length(replace(def, 'where lower(btrim(name))=', ''))) / length('where lower(btrim(name))=');
    if n <> 5 or strpos(def, 'declare linked text;') = 0 then raise exception 'Unexpected assign_department: %', n; end if;
    def := replace(def, 'where lower(btrim(name))=', 'where (department=''test'')=is_test and lower(btrim(name))=');
    def := replace(def, 'declare linked text;', 'declare is_test boolean := coalesce(new.department=''test'', app.in_test()); linked text;');
    execute def;
  end if;
  -- agent tools work with the real departments only
  for f in select * from (values ('app._ai_collection(jsonb)', 4), ('app._ai_enclosures(jsonb)', 2)) x(sig, cnt) loop
    def := pg_get_functiondef(f.sig::regprocedure);
    if strpos(def, 'department <> ''test''') = 0 then
      n := (length(def) - length(replace(def, 'where lower(btrim(name)) =', ''))) / length('where lower(btrim(name)) =');
      if n <> f.cnt then raise exception 'Unexpected %: %', f.sig, n; end if;
      execute replace(def, 'where lower(btrim(name)) =', 'where department <> ''test'' and lower(btrim(name)) =');
    end if;
  end loop;
  def := pg_get_functiondef('app.ai_ls(text)'::regprocedure);
  if strpos(def, 'department <> ''test''') = 0 then
    if strpos(def, 'on p.id = e.parent_id)') = 0 or strpos(def, 'on s.id = c.species_id)') = 0 then raise exception 'Unexpected ai_ls'; end if;
    def := replace(def, 'on p.id = e.parent_id)', 'on p.id = e.parent_id where e.department <> ''test'')');
    execute replace(def, 'on s.id = c.species_id)', 'on s.id = c.species_id where c.department <> ''test'')');
  end if;
  -- notes shared with someone cannot be marked from the other mode
  def := pg_get_functiondef('public.my_note_remind(uuid,boolean)'::regprocedure);
  if strpos(def, 'app.in_test()') = 0 then
    if strpos(def, 'if not found or not (') = 0 then raise exception 'Unexpected my_note_remind'; end if;
    execute replace(def, 'if not found or not (', 'if not found or r.test <> app.in_test() or not (');
  end if;
end $$;
commit;
