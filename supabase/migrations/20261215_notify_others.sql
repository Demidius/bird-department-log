-- Reminders for colleagues: a staff / admin account can create a notify_subs row for another active account
-- («Przypomnij też» / «Dla kogo», v2/js/notify.js). created_by = who set it (default: the caller).
-- Read / delete: the recipient (user_id) and the one who set it (created_by). Change: the recipient, or the one who set it (staff / admin).
-- Insert: always created_by = caller; own rows for any active account (as before), rows for others only by staff / admin and only
-- for active accounts. The Edge Function «notify» still sends only what the recipient's departments let them see.
alter table public.notify_subs add column if not exists created_by uuid references public.profiles(id) on delete set null;
update public.notify_subs set created_by = user_id where created_by is null;
alter table public.notify_subs alter column created_by set default auth.uid();
create index if not exists notify_subs_created_by on public.notify_subs (created_by);

drop policy if exists notify_subs_own on public.notify_subs;
drop policy if exists notify_subs_read on public.notify_subs;
drop policy if exists notify_subs_insert on public.notify_subs;
drop policy if exists notify_subs_update on public.notify_subs;
drop policy if exists notify_subs_delete on public.notify_subs;
create policy notify_subs_read on public.notify_subs for select to authenticated
  using ((user_id = (select auth.uid()) or created_by = (select auth.uid())) and (select app.can_read()));
create policy notify_subs_insert on public.notify_subs for insert to authenticated
  with check (created_by = (select auth.uid()) and (
    (user_id = (select auth.uid()) and (select app.can_read()))
    or ((select app.can_write()) and exists (select 1 from public.profiles p where p.id = user_id and p.active))));
create policy notify_subs_update on public.notify_subs for update to authenticated
  using (user_id = (select auth.uid()) or (created_by = (select auth.uid()) and (select app.can_write())))
  with check ((user_id = (select auth.uid()) and (select app.can_read())) or (created_by = (select auth.uid()) and (select app.can_write())));
create policy notify_subs_delete on public.notify_subs for delete to authenticated
  using (user_id = (select auth.uid()) or created_by = (select auth.uid()));
