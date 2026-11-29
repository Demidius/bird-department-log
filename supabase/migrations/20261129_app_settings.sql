-- Site settings set by the admin and shared by everyone (e.g. key 'look' = colours of the species name and calendar counters).
-- One JSON value per key. Everyone with access reads; only the admin writes. updated_at / updated_by are stamped by a trigger.
create table if not exists public.app_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,40}$'),
  value jsonb not null check (pg_column_size(value) <= 4000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, insert, update, delete on public.app_settings to authenticated;
drop policy if exists app_settings_read on public.app_settings;
create policy app_settings_read on public.app_settings for select to authenticated using ((select app.can_read()));
drop policy if exists app_settings_insert on public.app_settings;
create policy app_settings_insert on public.app_settings for insert to authenticated with check ((select app.is_admin()));
drop policy if exists app_settings_update on public.app_settings;
create policy app_settings_update on public.app_settings for update to authenticated using ((select app.is_admin())) with check ((select app.is_admin()));
drop policy if exists app_settings_delete on public.app_settings;
create policy app_settings_delete on public.app_settings for delete to authenticated using ((select app.is_admin()));

create or replace function app.settings_stamp() returns trigger language plpgsql set search_path = '' as $f$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $f$;
drop trigger if exists app_settings_stamp on public.app_settings;
create trigger app_settings_stamp before insert or update on public.app_settings for each row execute function app.settings_stamp();

do $p$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings') then
    alter publication supabase_realtime add table public.app_settings;
  end if;
end $p$;
