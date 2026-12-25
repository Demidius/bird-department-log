-- «Badania» (owner's request, 25.12.2026): studies, the first type is hand-rearing a chick (kind 'feeding').
-- studies → study_foods (concentration: dry_g grams per water_ml of water), study_animals (participants: day1 = date of the first day,
-- day1_no = its number, e.g. 15), study_entries (a feeding and / or a weighing with its time). Photos of a food: photos.owner_type 'study_food'.
-- A deleted animal card leaves the study data (animal_id → null, animal_name stays); a deleted study takes everything with it.
begin;
create table if not exists public.studies (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('ptaszarnia', 'cites', 'test')),
  kind text not null default 'feeding' check (kind in ('feeding')),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  note text not null default '' check (char_length(note) <= 4000),
  unit text not null default 'ml' check (unit in ('ml', 'g')),
  status text not null default 'active' check (status in ('active', 'done')),
  ended date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.study_foods (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  department text not null,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  dry_g numeric check (dry_g between 0 and 100000),
  water_ml numeric check (water_ml between 0 and 100000),
  note text not null default '' check (char_length(note) <= 4000),
  sort int not null default 0,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (study_id, id)
);
create table if not exists public.study_animals (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  department text not null,
  animal_id uuid references public.collection(id) on delete set null,
  animal_name text not null default '' check (char_length(animal_name) <= 400),
  day1 date not null,
  day1_no int not null default 1 check (day1_no between 0 and 9999),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (study_id, id),
  unique (study_id, animal_id)
);
-- the pairs (study_id, …) keep an entry, its animal and its food in one study; no «on delete» there: an animal or a food with entries stays
create table if not exists public.study_entries (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  department text not null,
  participant_id uuid not null,
  food_id uuid,
  at timestamptz not null,
  given numeric check (given between 0 and 100000),
  weight_g numeric check (weight_g > 0 and weight_g <= 1000000),
  slot text check (slot ~ '^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$'), -- the planned feeding it answers (study_plans), Warsaw time
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (given is not null or weight_g is not null),
  foreign key (study_id, participant_id) references public.study_animals (study_id, id),
  foreign key (study_id, food_id) references public.study_foods (study_id, id)
);
-- «Plan karmienia»: feeding times for a day or a period; participant_id null — all animals, day_to null — until the study ends;
-- remind — who gets a push (Edge Function notify), lead — minutes earlier
create table if not exists public.study_plans (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  department text not null,
  participant_id uuid,
  day_from date not null,
  day_to date check (day_to >= day_from),
  times text[] not null check (cardinality(times) between 1 and 24 and array_position(times, null) is null and array_to_string(times, ',') ~ '^([01]\d|2[0-3]):[0-5]\d(,([01]\d|2[0-3]):[0-5]\d)*$'),
  food_id uuid,
  amount numeric check (amount between 0 and 100000),
  remind uuid[] not null default '{}' check (cardinality(remind) <= 50),
  lead int not null default 0 check (lead in (0, 15, 30)),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (study_id, participant_id) references public.study_animals (study_id, id) on delete cascade,
  foreign key (study_id, food_id) references public.study_foods (study_id, id) on delete set null (food_id)
);
create index if not exists study_plans_study_idx on public.study_plans (study_id, participant_id);
create index if not exists study_plans_food_idx on public.study_plans (study_id, food_id);
create index if not exists study_plans_created_by_idx on public.study_plans (created_by);
create index if not exists studies_created_by_idx on public.studies (created_by);
create index if not exists study_foods_created_by_idx on public.study_foods (created_by);
create index if not exists study_animals_animal_idx on public.study_animals (animal_id);
create index if not exists study_animals_created_by_idx on public.study_animals (created_by);
create index if not exists study_entries_participant_idx on public.study_entries (study_id, participant_id, at);
create index if not exists study_entries_food_idx on public.study_entries (study_id, food_id);
create index if not exists study_entries_created_by_idx on public.study_entries (created_by);

-- the department always comes from the study; the author and the study never change; an animal must be of the same department
create or replace function app.study_scope() returns trigger language plpgsql set search_path = '' as $$
declare d text;
begin
  if tg_op = 'UPDATE' then
    if new.created_by is distinct from old.created_by and new.created_by is not null then new.created_by := old.created_by; end if;
    if tg_table_name = 'studies' then new.department := old.department; new.updated_at := now(); return new; end if;
    new.study_id := old.study_id; new.department := old.department; return new;
  end if;
  if tg_table_name = 'studies' then return new; end if;
  select department into d from public.studies where id = new.study_id;
  if d is null then raise insufficient_privilege; end if;
  new.department := d;
  if tg_table_name = 'study_animals' then
    if not exists (select 1 from public.collection c where c.id = new.animal_id and c.department = d) then raise check_violation; end if;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['studies', 'study_foods', 'study_animals', 'study_entries', 'study_plans'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists zz_study_scope on public.%I', t);
    execute format('create trigger zz_study_scope before insert or update on public.%I for each row execute function app.study_scope()', t);
    execute format('drop policy if exists department_access on public.%I', t);
    execute format('create policy department_access on public.%I as restrictive for all to authenticated using (department = any ((select app.active_departments())::text[])) with check (department = any ((select app.active_departments())::text[]))', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select app.can_read()))', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select app.can_write()) and created_by = (select auth.uid()))', t || '_insert', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant select on public.%I to service_role', t); -- the notify Edge Function reads them
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
  -- the study, its foods and participants: any staff changes them; entries: the author or an administrator, like records
  foreach t in array array['studies', 'study_foods', 'study_animals', 'study_plans'] loop
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select app.can_write())) with check ((select app.can_write()))', t || '_update', t);
  end loop;
  foreach t in array array['study_foods', 'study_animals', 'study_plans'] loop
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select app.can_write()))', t || '_delete', t);
  end loop;
end $$;
drop policy if exists study_entries_update on public.study_entries;
create policy study_entries_update on public.study_entries for update to authenticated
  using ((select app.is_admin()) or ((select app.can_write()) and created_by = (select auth.uid())))
  with check ((select app.is_admin()) or ((select app.can_write()) and created_by = (select auth.uid())));
drop policy if exists study_entries_delete on public.study_entries;
create policy study_entries_delete on public.study_entries for delete to authenticated
  using ((select app.is_admin()) or ((select app.can_write()) and created_by = (select auth.uid())));
drop policy if exists studies_delete on public.studies;
create policy studies_delete on public.studies for delete to authenticated
  using ((select app.is_admin()) or ((select app.can_write()) and created_by = (select auth.uid())));

-- photos of a food
alter table public.photos drop constraint if exists photos_owner_type_check;
alter table public.photos add constraint photos_owner_type_check check (owner_type in ('record', 'bird', 'species', 'encl', 'drug', 'study_food'));
create or replace function app.photo_scope() returns trigger language plpgsql set search_path = '' as $$
begin
 case new.owner_type
 when 'bird' then select department into strict new.department from public.collection where id=new.owner_id;
 when 'encl' then select department into strict new.department from public.enclosures where id=new.owner_id;
 when 'record' then select department into strict new.department from public.records where id=new.owner_id;
 when 'drug' then select department into strict new.department from public.drugs where id=new.owner_id;
 when 'study_food' then select department into strict new.department from public.study_foods where id=new.owner_id;
 when 'species' then perform 1 from public.species where id=new.owner_id; if not found then raise check_violation; end if; new.department:=null;
 else raise check_violation; end case;
 return new;
exception when no_data_found then raise check_violation using message='Photo owner unavailable';
end $$;
create or replace function app.drop_owner_photos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.photos p where p.owner_id = old.id
    and p.owner_type = case tg_table_name when 'records' then 'record' when 'collection' then 'bird' when 'enclosures' then 'encl' when 'drugs' then 'drug' when 'study_foods' then 'study_food' else 'species' end;
  return old;
end $$;
drop trigger if exists study_foods_drop_photos on public.study_foods;
create trigger study_foods_drop_photos after delete on public.study_foods for each row execute function app.drop_owner_photos();
drop trigger if exists studies_log on public.studies;
create trigger studies_log after insert or update or delete on public.studies for each row execute function app.log_change();
commit;
