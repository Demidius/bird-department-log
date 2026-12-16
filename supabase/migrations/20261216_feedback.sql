-- Shared application feedback, independent of animal and department records.
create table if not exists public.feedback_tasks (
 id uuid primary key default gen_random_uuid(),
 created_by uuid default auth.uid() references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 kind text not null check (kind in ('idea','bug','question')),
 status text not null default 'new' check (status in ('new','working','done','rejected')),
 body text not null check (length(body) between 1 and 4000 and body ~ '[^[:space:]]')
);
create table if not exists public.feedback_comments (
 id uuid primary key default gen_random_uuid(),
 task_id uuid not null references public.feedback_tasks(id) on delete cascade,
 created_by uuid default auth.uid() references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 body text not null check (length(body) between 1 and 2000 and body ~ '[^[:space:]]')
);
create index if not exists feedback_thread on public.feedback_comments(task_id,created_at);
alter table public.feedback_tasks enable row level security;
revoke all on public.feedback_tasks from public, anon, authenticated;
grant select, insert (kind,body) on public.feedback_tasks to authenticated;
drop policy if exists feedback_read on public.feedback_tasks;
create policy feedback_read on public.feedback_tasks for select to authenticated using ((select app.can_read()));
drop policy if exists feedback_write on public.feedback_tasks;
create policy feedback_write on public.feedback_tasks for insert to authenticated
 with check ((select app.can_write()) and created_by = (select auth.uid()) and status = 'new');
alter table public.feedback_comments enable row level security;
revoke all on public.feedback_comments from public, anon, authenticated;
grant select, insert (task_id,body) on public.feedback_comments to authenticated;
drop policy if exists feedback_read on public.feedback_comments;
create policy feedback_read on public.feedback_comments for select to authenticated using ((select app.can_read()));
drop policy if exists feedback_write on public.feedback_comments;
create policy feedback_write on public.feedback_comments for insert to authenticated
 with check ((select app.can_write()) and created_by = (select auth.uid()));
grant update (status), delete on public.feedback_tasks to authenticated;
drop policy if exists feedback_status on public.feedback_tasks;
create policy feedback_status on public.feedback_tasks for update to authenticated
 using ((select app.is_admin())) with check ((select app.is_admin()));
drop policy if exists feedback_delete on public.feedback_tasks;
create policy feedback_delete on public.feedback_tasks for delete to authenticated
 using ((select app.can_write()) and created_by = (select auth.uid()));
