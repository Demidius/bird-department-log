-- Visible area ("frame") of a department photo: pos = {x, y, z} (x, y = point in % kept in view, z = zoom 1–3), the same for everyone.
-- Photos could not be updated before (no update policy); now only the column pos may be changed, by those who can write.
alter table public.photos add column if not exists pos jsonb check (pos is null or (jsonb_typeof(pos) = 'object' and pg_column_size(pos) <= 200));
revoke update on public.photos from anon, authenticated;
grant update (pos) on public.photos to authenticated;
drop policy if exists photos_update_pos on public.photos;
create policy photos_update_pos on public.photos for update to authenticated using ((select app.can_write())) with check ((select app.can_write()));
