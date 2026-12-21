-- Private notes (owner's request, 21.12.2026): «Notatka» with «Tylko dla mnie». Only the author reads, writes or deletes them —
-- no other account, admins included. A table of their own, not public.records, so nothing copies them out:
-- no change_log trigger, no notify queue, no comments / photos, and the report / notify Edge Functions never read it.
-- Same shape as records (the app shows them in the author's journal, card and «Teraz»); f.rem = 'YYYY-MM-DD' — remind from
-- that day in «Teraz», f.done = when it was marked done.
create table if not exists public.my_notes (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  department text,
  type text not null default 'obs' check (type = 'obs'),
  species_id uuid,
  bird text not null default '—' check (length(btrim(bird)) between 1 and 200),
  event_at timestamptz not null default now(),
  f jsonb not null default '{}'::jsonb check (jsonb_typeof(f) = 'object' and length(f::text) <= 4000),
  note text not null default '' check (length(note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists my_notes_owner on public.my_notes (created_by, event_at);
alter table public.my_notes enable row level security;
revoke all on public.my_notes from anon, authenticated;
grant select, delete on public.my_notes to authenticated;
grant insert (id, created_by, department, type, species_id, bird, event_at, f, note) on public.my_notes to authenticated;
grant update (department, species_id, bird, event_at, f, note) on public.my_notes to authenticated;
drop policy if exists my_notes_own on public.my_notes;
create policy my_notes_own on public.my_notes for all to authenticated
  using ((select app.can_read()) and created_by = (select auth.uid()))
  with check ((select app.can_read()) and created_by = (select auth.uid()));

create or replace function app.my_notes_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.created_by := old.created_by; return new; end $$;
revoke all on function app.my_notes_touch() from public, anon, authenticated;
drop trigger if exists my_notes_touch on public.my_notes;
create trigger my_notes_touch before update on public.my_notes for each row execute function app.my_notes_touch();

-- realtime: RLS applies, so each account only hears its own notes
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'my_notes') then
    alter publication supabase_realtime add table public.my_notes;
  end if;
end $$;
