alter table public.feedback_tasks add column if not exists archived boolean not null default false;
-- feedback_status already restricts UPDATE to administrators.
grant update (archived) on public.feedback_tasks to authenticated;
alter policy feedback_delete on public.feedback_tasks using (
  (select app.is_admin()) or ((select app.can_write()) and created_by = (select auth.uid()))
);
alter policy feedback_read on public.feedback_tasks using (
  (select app.can_read()) and (not archived or (select app.is_admin()))
);
alter policy feedback_read on public.feedback_comments using (
  (select app.can_read()) and exists (select 1 from public.feedback_tasks t where t.id = task_id)
);
alter policy feedback_write on public.feedback_comments with check (
  (select app.can_write()) and created_by = (select auth.uid())
  and exists (select 1 from public.feedback_tasks t where t.id = task_id and not t.archived)
);
