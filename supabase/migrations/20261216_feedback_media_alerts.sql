-- Store small compressed screenshots with the post so inserts and cascades are atomic.
create or replace function app.valid_feedback_images(p text[]) returns boolean
language sql immutable security invoker set search_path = '' as $$
 select cardinality(p) <= 3 and coalesce(array_ndims(p),1)=1 and not exists (
   select 1 from unnest(p) as x where x is null or length(x) not between 24 and 960000
     or left(x,4) <> '/9j/' or x ~ '[^a-zA-Z0-9+/=]'
 )
$$;
revoke all on function app.valid_feedback_images(text[]) from public, anon;
grant execute on function app.valid_feedback_images(text[]) to authenticated;
alter table public.feedback_tasks add column if not exists pictures text[] not null default '{}' check (app.valid_feedback_images(pictures));
alter table public.feedback_tasks add column if not exists picture_count integer generated always as (cardinality(pictures)) stored;
grant insert (pictures) on public.feedback_tasks to authenticated;
alter table public.feedback_comments add column if not exists pictures text[] not null default '{}' check (app.valid_feedback_images(pictures));
alter table public.feedback_comments add column if not exists picture_count integer generated always as (cardinality(pictures)) stored;
grant insert (pictures) on public.feedback_comments to authenticated;

create table if not exists public.feedback_watches (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references public.profiles on delete cascade,
 task_id uuid references public.feedback_tasks on delete cascade,
 unique nulls not distinct (user_id,task_id)
);
create index if not exists feedback_watch_task on public.feedback_watches(task_id);
alter table public.feedback_watches enable row level security;
revoke all on public.feedback_watches from public, anon, authenticated;
grant select,insert(task_id),delete on public.feedback_watches to authenticated;
drop policy if exists watch_own on public.feedback_watches;
create policy watch_own on public.feedback_watches for all to authenticated
 using (user_id=(select auth.uid()) and (select app.can_read()))
 with check (user_id=(select auth.uid()) and (select app.can_read()) and (task_id is not null or (select app.is_admin())));

-- Snapshot recipients before a delete cascades, but never put private message text on lock screens.
create table if not exists public.feedback_alerts (
 id bigint generated always as identity primary key,
 user_id uuid not null references public.profiles on delete cascade,
 task_id uuid not null, action text not null, global_only boolean not null,
 created_at timestamptz not null default now()
);
alter table public.feedback_alerts enable row level security;
revoke all on public.feedback_alerts from public, anon, authenticated;
grant select,delete on public.feedback_alerts to service_role;
create or replace function app.queue_feedback_alert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare tid uuid; event text;
begin
 if tg_op='DELETE' then
   tid:=old.id; event:='deleted';
 elsif tg_table_name='feedback_comments' then
   tid:=new.task_id; event:='comment';
 elsif tg_op='UPDATE' then
   if new.status=old.status then return new; end if;
   tid:=new.id; event:=new.status;
 else
   tid:=new.id; event:='created';
 end if;
 insert into public.feedback_alerts(user_id,task_id,action,global_only)
 select w.user_id,tid,event,bool_and(w.task_id is null)
 from public.feedback_watches w join public.profiles p on p.id=w.user_id
 where p.active and w.user_id is distinct from auth.uid()
   and (w.task_id=tid or (w.task_id is null and p.role='admin'))
   and not exists (select from public.notify_pause n where n.user_id=w.user_id and n.until>now())
 group by w.user_id;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function app.queue_feedback_alert() from public,anon,authenticated;
drop trigger if exists feedback_alert on public.feedback_tasks;
create trigger feedback_alert before insert or update of status or delete on public.feedback_tasks
 for each row execute function app.queue_feedback_alert();
drop trigger if exists feedback_alert on public.feedback_comments;
create trigger feedback_alert after insert on public.feedback_comments
 for each row execute function app.queue_feedback_alert();
