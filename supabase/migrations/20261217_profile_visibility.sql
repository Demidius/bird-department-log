-- Picker visibility is independent of authentication, roles and existing entries.
alter table public.profiles
  add column if not exists show_in_lists boolean not null default true;
