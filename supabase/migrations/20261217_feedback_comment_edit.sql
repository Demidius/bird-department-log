-- «Zgłoszenia»: the author can edit the text of their own comment (edited_at is set by the database) and delete it;
-- an administrator can delete any comment. Pictures, thread and author never change.
alter table public.feedback_comments add column if not exists edited_at timestamptz;
create or replace function app.feedback_comment_edited() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 if new.body is distinct from old.body then new.edited_at := now(); else new.edited_at := old.edited_at; end if;
 return new;
end $$;
revoke all on function app.feedback_comment_edited() from public, anon;
drop trigger if exists feedback_comment_edited on public.feedback_comments;
create trigger feedback_comment_edited before update on public.feedback_comments
 for each row execute function app.feedback_comment_edited();
grant update (body), delete on public.feedback_comments to authenticated;
drop policy if exists feedback_edit on public.feedback_comments;
create policy feedback_edit on public.feedback_comments for update to authenticated
 using ((select app.can_write()) and created_by = (select auth.uid()))
 with check ((select app.can_write()) and created_by = (select auth.uid()));
drop policy if exists feedback_delete on public.feedback_comments;
create policy feedback_delete on public.feedback_comments for delete to authenticated
 using (((select app.can_write()) and created_by = (select auth.uid())) or (select app.is_admin()));
