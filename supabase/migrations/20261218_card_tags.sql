-- Card tags (owner's request, 18.12.2026): every department keeps its own list of tags («Dowód rzeczowy», «Planowany wywóz»…),
-- ordered by hand (sort); an animal card holds several (collection.tags, ids). Staff / admin of the department create, rename,
-- reorder and delete them; deleting a tag takes it off every card (trigger, past the cards' RLS).
create table if not exists public.card_tags (
  id uuid primary key default gen_random_uuid(),
  department text not null default 'ptaszarnia',
  name text not null check (length(btrim(name)) between 1 and 40),
  color smallint not null default 0 check (color between 0 and 7),
  sort integer not null default 0,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists card_tags_name on public.card_tags (department, lower(btrim(name)));
alter table public.card_tags enable row level security;
revoke all on public.card_tags from anon, authenticated;
grant select, delete on public.card_tags to authenticated;
grant insert (department, name, color, sort, created_by) on public.card_tags to authenticated;
grant update (name, color, sort) on public.card_tags to authenticated;
drop policy if exists card_tags_read on public.card_tags;
create policy card_tags_read on public.card_tags for select to authenticated using ((select app.can_read()));
drop policy if exists card_tags_write on public.card_tags;
create policy card_tags_write on public.card_tags for insert to authenticated with check ((select app.can_write()) and created_by = (select auth.uid()));
drop policy if exists card_tags_update on public.card_tags;
create policy card_tags_update on public.card_tags for update to authenticated using ((select app.can_write())) with check ((select app.can_write()));
drop policy if exists card_tags_delete on public.card_tags;
create policy card_tags_delete on public.card_tags for delete to authenticated using ((select app.can_write()));
drop policy if exists department_access on public.card_tags;
create policy department_access on public.card_tags as restrictive for all to authenticated
  using (department = any((select app.active_departments())::text[])) with check (department = any((select app.active_departments())::text[]));

alter table public.collection add column if not exists tags uuid[] not null default '{}';
grant update (tags) on public.collection to authenticated;

create or replace function app.card_tag_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.collection set tags = array_remove(tags, old.id) where old.id = any(tags);
  return old;
end $$;
revoke all on function app.card_tag_gone() from public, anon, authenticated;
drop trigger if exists card_tag_gone on public.card_tags;
create trigger card_tag_gone after delete on public.card_tags for each row execute function app.card_tag_gone();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'card_tags') then
    alter publication supabase_realtime add table public.card_tags;
  end if;
end $$;
