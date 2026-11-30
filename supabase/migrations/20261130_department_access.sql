-- Current records and accounts belong to Ptaszarnia. A new account has no
-- operational access until the administrator explicitly assigns departments.
alter table public.profiles add column departments text[] not null default array['ptaszarnia']::text[]
  check (departments <@ array['ptaszarnia','cites']::text[] and array_position(departments,null) is null);
alter table public.profiles alter column departments set default '{}'::text[];

create table public.department_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  muted text[] not null default '{}' check (muted <@ array['ptaszarnia','cites']::text[] and array_position(muted,null) is null)
);
alter table public.department_preferences enable row level security;
revoke all on public.department_preferences from public, anon, authenticated;
grant select, insert, update on public.department_preferences to authenticated;
create policy own_preferences on public.department_preferences for all to authenticated
 using (user_id=(select auth.uid()) and (select app.can_read()))
 with check (user_id=(select auth.uid()) and (select app.can_read()));

create function app.active_departments() returns text[] language sql stable security definer set search_path='' as $$
  select array(select distinct d from public.profiles p cross join lateral unnest(p.departments) d
    left join public.department_preferences pref on pref.user_id=p.id
    where p.id=(select auth.uid()) and p.active and (cardinality(p.departments)=1 or not(d=any(coalesce(pref.muted,'{}')))))
$$;
revoke all on function app.active_departments() from public,anon;
grant execute on function app.active_departments() to authenticated;
create policy profile_department on public.profiles as restrictive for select to authenticated
 using (id=(select auth.uid()) or (select app.is_admin()) or departments && (select app.active_departments()));

do $$
declare t text;
begin
 foreach t in array array['collection','records','enclosures','drugs','change_log'] loop
  execute format('alter table public.%I add column department text not null default %L check (department in (%L,%L))',t,'ptaszarnia','ptaszarnia','cites');
  if t <> 'change_log' then execute format('alter table public.%I alter column department drop default',t); end if;
  execute format('create index %I on public.%I(department)',t||'_department_idx',t);
  execute format('create policy department_access on public.%I as restrictive for all to authenticated using (department=any((select app.active_departments())::text[])) with check (department=any((select app.active_departments())::text[]))',t);
 end loop;
 foreach t in array array['birds','bird_events'] loop
  execute format('create policy archived_birdhouse on public.%I as restrictive for all to authenticated using (%L=any((select app.active_departments())::text[])) with check (%L=any((select app.active_departments())::text[]))',t,'ptaszarnia','ptaszarnia');
 end loop;
end $$;

create policy account_audit_admin on public.change_log as restrictive for select to authenticated
 using (entity <> 'profiles' or (select app.is_admin()));

-- Different departments stock their own medicines, including the same trade name.
create unique index drugs_department_name on public.drugs(department,lower(btrim(name)));
drop index public.drugs_name_key;

-- The original role and authorship policies continue to apply to every write.
-- Keep historical name links unique; validate their department on new links.
create function app.assign_department() returns trigger language plpgsql set search_path='' as $$
declare linked text; n text; ids text[]; dep text; existing jsonb := case when tg_op='UPDATE' then to_jsonb(old) else '{}' end;
begin
 if tg_op='UPDATE' and new.department is distinct from old.department then raise insufficient_privilege; end if;
 if tg_table_name='enclosures' then
   if new.parent_id is not null and (existing->>'parent_id') is distinct from new.parent_id::text then
     select department into strict linked from public.enclosures where id=new.parent_id;
   end if;
 elsif tg_table_name='collection' then
   if coalesce(new.encl,'')<>'' and (existing->>'encl') is distinct from new.encl then
     select department into strict linked from public.enclosures where lower(btrim(name))=lower(btrim(new.encl));
   end if;
   if new.parents is distinct from existing->'parents' then
     for n in select jsonb_array_elements_text(new.parents) loop
       select department into strict dep from public.collection where id=n::uuid;
       if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
     end loop;
   end if;
 elsif tg_table_name='records' then
   if nullif(new.f->>'place','') is not null then
     if new.f->>'place' is distinct from existing->'f'->>'place' or new.bird is distinct from existing->>'bird' then
       select department into strict linked from public.enclosures where lower(btrim(name))=lower(btrim(new.f->>'place'));
       if lower(btrim(new.bird))<>lower(btrim(new.f->>'place')) then raise check_violation; end if;
     end if;
   elsif coalesce(new.bird,'') not in ('','—') and (new.bird is distinct from existing->>'bird' or existing->'f' ? 'place') then
     select department into strict linked from public.collection where lower(btrim(name))=lower(btrim(new.bird));
   end if;
   foreach n in array array['rx','of','feedPlan'] loop
     if nullif(new.f->>n,'') is not null and new.f->>n is distinct from existing->'f'->>n then
       select department into strict dep from public.records where id=(new.f->>n)::uuid;
       if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
     end if;
   end loop;
   if new.type='expo' or coalesce(new.f->>'k',new.type)='arrive' then
     ids:=case when new.type='expo' then array['from','to'] else array['to'] end;
     foreach n in array ids loop
       if nullif(new.f->>n,'') is not null and new.f->>n is distinct from existing->'f'->>n then
         select department into strict dep from public.enclosures where lower(btrim(name))=lower(btrim(new.f->>n));
         if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
       end if;
     end loop;
   end if;
   foreach n in array array['par','kids'] loop
     if jsonb_typeof(new.f->n)='array' and new.f->n is distinct from existing->'f'->n then
       for dep in select jsonb_array_elements_text(new.f->n) loop
         select department into strict dep from public.collection where lower(btrim(name))=lower(btrim(dep));
         if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
       end loop;
     end if;
   end loop;
 end if;
 if new.department is null then
   new.department:=linked;
   if new.department is null then
     if auth.uid() is null then new.department:='ptaszarnia';
     else ids:=app.active_departments(); if cardinality(ids)=1 then new.department:=ids[1]; end if;
     end if;
   end if;
 end if;
 if new.department is null or (linked is not null and new.department<>linked) then raise check_violation using message='Choose a matching department'; end if;
 return new;
exception when no_data_found then raise check_violation using message='Linked card unavailable';
end $$;
do $$ declare t text; begin
 foreach t in array array['collection','enclosures','records','drugs'] loop
  execute format('create trigger zz_department before insert or update on public.%I for each row execute function app.assign_department()',t);
 end loop;
end $$;

-- Name-based cascades must stay in the source department even when a place
-- and an animal happen to share the same name.
create or replace function app.collection_sync() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if lower(btrim(new.name))<>lower(btrim(old.name)) or new.species_id is distinct from old.species_id then
   update public.records r set bird=new.name, species_id=coalesce(new.species_id,r.species_id)
    where r.department=old.department and not (r.f ? 'place') and lower(btrim(r.bird))=lower(btrim(old.name));
 end if;
 return new;
end $$;
create or replace function app.enclosure_sync() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if btrim(new.name)<>btrim(old.name) then
   update public.collection set encl=btrim(new.name)
    where department=old.department and lower(btrim(encl))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('to',btrim(new.name))
    where department=old.department and (type='expo' or f->>'k'='arrive') and lower(btrim(f->>'to'))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('from',btrim(new.name))
    where department=old.department and type='expo' and lower(btrim(f->>'from'))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('place',btrim(new.name)), bird=btrim(new.name)
    where department=old.department and lower(btrim(f->>'place'))=lower(btrim(old.name));
 end if;
 return new;
end $$;

-- Persist the original department on audit rows, including after deletion.
alter table public.photos add column department text check(department in ('ptaszarnia','cites'));
update public.photos set department='ptaszarnia' where owner_type<>'species';
create function app.photo_scope() returns trigger language plpgsql set search_path='' as $$
begin
 case new.owner_type
 when 'bird' then select department into strict new.department from public.collection where id=new.owner_id;
 when 'encl' then select department into strict new.department from public.enclosures where id=new.owner_id;
 when 'record' then select department into strict new.department from public.records where id=new.owner_id;
 when 'drug' then select department into strict new.department from public.drugs where id=new.owner_id;
 when 'species' then perform 1 from public.species where id=new.owner_id; if not found then raise check_violation; end if; new.department:=null;
 else raise check_violation; end case;
 return new;
exception when no_data_found then raise check_violation using message='Photo owner unavailable';
end $$;
create trigger photo_scope before insert on public.photos for each row execute function app.photo_scope();
create policy photo_department on public.photos as restrictive for all to authenticated
 using (department is null or department=any((select app.active_departments())::text[]))
 with check (department is null or department=any((select app.active_departments())::text[]));
create policy comment_department on public.comments as restrictive for all to authenticated
 using (exists(select 1 from public.records r where r.id=record_id))
 with check (exists(select 1 from public.records r where r.id=record_id));
create function app.check_reply_owner() returns trigger language plpgsql set search_path='' as $$
begin
 if new.parent_id is not null and not exists(select 1 from public.comments c where c.id=new.parent_id and c.record_id=new.record_id) then raise check_violation; end if;
 return new;
end $$;
create trigger check_reply_owner before insert on public.comments for each row execute function app.check_reply_owner();

create policy media_department_read on storage.objects as restrictive for select to authenticated using (
 case bucket_id
 when 'journal-photos' then exists (select 1 from public.photos p where p.path=regexp_replace(objects.name,'_t\.jpg$','.jpg'))
 when 'bird-photos' then 'ptaszarnia'=any((select app.active_departments())::text[])
 else true end
);
create policy media_department_delete on storage.objects as restrictive for delete to authenticated using (
 case bucket_id
 when 'journal-photos' then exists (select 1 from public.photos p where p.path=regexp_replace(objects.name,'_t\.jpg$','.jpg'))
 when 'bird-photos' then 'ptaszarnia'=any((select app.active_departments())::text[])
 else true end
);

do $$ declare def text; begin
 def:=pg_get_functiondef('app.log_change()'::regprocedure);
 if strpos(def,'(actor, kind, entity')=0 then raise exception 'Unexpected audit definition'; end if;
 def:=replace(def,'(actor, kind, entity','(department, actor, kind, entity');
 def:=replace(def,'values (auth.uid(),','values (coalesce(r->>''department'', (app.active_departments())[1], ''ptaszarnia''), auth.uid(),');
 execute def;
 def:=pg_get_functiondef('public.split_collection_group(uuid,timestamptz,jsonb)'::regprocedure);
 if strpos(def,'new_id, left(base_name')=0 then raise exception 'Unexpected split definition'; end if;
 def:=replace(def,'id, name, species_id, sex, encl','department, id, name, species_id, sex, encl');
 def:=replace(def,'new_id, left(base_name','source.department, new_id, left(base_name');
 execute def;
end $$;

-- Recheck access changes in other signed-in sessions.
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime') then
   alter publication supabase_realtime add table public.department_preferences;
 end if;
end $$;
