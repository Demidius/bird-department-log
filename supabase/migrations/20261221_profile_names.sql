-- Staff cards: first name, last name and the unit / department as written in documents (owner, 21.12.2026).
-- Used to fill the printed «Wniosek o eutanazję» (sender block and «Dane wnioskującego»); set by an administrator in the staff card
-- (Edge Function admin-users). display_name stays the short name shown in the journal.
alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists unit text;
