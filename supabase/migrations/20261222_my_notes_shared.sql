-- Private notes with participants (owner, 21.12.2026): the author may add any colleagues (shared_with). They read the note and its
-- reminder; only the author changes or deletes it. «Gotowe» / «Przypomnij jutro» on the reminder is the RPC my_note_remind, open
-- to the author and the participants, and changes only f.done / f.rem. Nobody else reads it — admins included.
alter table public.my_notes add column if not exists shared_with uuid[] not null default '{}'
  check (cardinality(shared_with) <= 100);
grant insert (shared_with) on public.my_notes to authenticated;
grant update (shared_with) on public.my_notes to authenticated;
create index if not exists my_notes_shared on public.my_notes using gin (shared_with);

drop policy if exists my_notes_own on public.my_notes;
drop policy if exists my_notes_read on public.my_notes;
drop policy if exists my_notes_insert on public.my_notes;
drop policy if exists my_notes_update on public.my_notes;
drop policy if exists my_notes_delete on public.my_notes;
create policy my_notes_read on public.my_notes for select to authenticated
  using ((select app.can_read()) and (created_by = (select auth.uid()) or (select auth.uid()) = any(shared_with)));
create policy my_notes_insert on public.my_notes for insert to authenticated
  with check ((select app.can_read()) and created_by = (select auth.uid()));
create policy my_notes_update on public.my_notes for update to authenticated
  using ((select app.can_read()) and created_by = (select auth.uid()))
  with check ((select app.can_read()) and created_by = (select auth.uid()));
create policy my_notes_delete on public.my_notes for delete to authenticated
  using ((select app.can_read()) and created_by = (select auth.uid()));

-- p_done true → f.done = now (ms); false → f.rem = tomorrow in Warsaw. Author or a participant only.
create or replace function public.my_note_remind(p_id uuid, p_done boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); r public.my_notes;
begin
  if u is null or not app.can_read() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.my_notes where id = p_id for update;
  if not found or not (r.created_by = u or u = any(r.shared_with)) then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_done then
    update public.my_notes set f = f || jsonb_build_object('done', (extract(epoch from now()) * 1000)::bigint) where id = p_id returning * into r;
  else
    update public.my_notes set f = (f - 'done') || jsonb_build_object('rem', to_char((now() at time zone 'Europe/Warsaw')::date + 1, 'YYYY-MM-DD')) where id = p_id returning * into r;
  end if;
  return to_jsonb(r);
end $$;
revoke all on function public.my_note_remind(uuid, boolean) from public, anon;
grant execute on function public.my_note_remind(uuid, boolean) to authenticated;
