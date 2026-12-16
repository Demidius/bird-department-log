-- «Urlop od powiadomień» (v2/js/ntfpause.js): one row per account; until = when pushes come back. While until is in the future the
-- Edge Function «notify» sends nothing to that account. Each account reads and changes only its own row.
create table if not exists public.notify_pause (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  until timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.notify_pause enable row level security;
revoke all on public.notify_pause from public, anon, authenticated;
grant select, insert, update, delete on public.notify_pause to authenticated;
drop policy if exists notify_pause_own on public.notify_pause;
create policy notify_pause_own on public.notify_pause for all to authenticated
  using (user_id = (select auth.uid()) and (select app.can_read()))
  with check (user_id = (select auth.uid()) and (select app.can_read()));
