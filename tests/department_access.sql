-- Run against the migrated journal; all fixtures and temporary grants are rolled back.
begin;
create temporary table dept_fixture as
select (select id from public.profiles where active and role='staff' order by id limit 1) as staff,
 (select id from public.species order by id limit 1) as species, gen_random_uuid() as place,
 gen_random_uuid() as animal, gen_random_uuid() as event, gen_random_uuid() as comment_id;
grant select on dept_fixture to authenticated;
update public.profiles set departments=array['cites'] where id=(select staff from dept_fixture);
select set_config('request.jwt.claim.sub',(select staff::text from dept_fixture),true);
set local role authenticated;
do $$
declare x record; total integer; p text; a text;
begin
 select * into strict x from dept_fixture;
 if not app.can_write() or not exists(select 1 from public.species where id=x.species) then raise exception 'Missing test fixtures'; end if;
 if exists(select from public.collection where department='ptaszarnia') or exists(select from public.change_log where department='ptaszarnia') then raise exception 'Unassigned department is visible'; end if;
 p:='Test '||x.place; a:='Test '||x.animal;
 insert into public.enclosures(id,name,kind,created_by) values (x.place,p,'building',x.staff);
 insert into public.collection(id,name,species_id,encl,created_by) values(x.animal,a,x.species,p,x.staff);
 insert into public.records(id,type,bird,species_id,event_at,f,created_by) values(x.event,'obs',a,x.species,now(),'{}',x.staff);
 insert into public.comments(id,record_id,body,created_by) values(x.comment_id,x.event,'test',x.staff);
 insert into public.photos(owner_type,owner_id,path,created_by) values('record',x.event,x.staff::text||'/'||x.event::text||'.jpg',x.staff);
 if not exists(select from public.photos where owner_id=x.event and department='cites') or
    not exists(select from public.change_log where department='cites' and entity_id=x.event) then raise exception 'Missing inherited scope'; end if;
 begin
   insert into public.enclosures(name,kind,created_by,department) values('Test '||gen_random_uuid(),'building',x.staff,'ptaszarnia');
   raise exception 'Foreign department insert was allowed';
 exception when insufficient_privilege then null; end;
 update public.collection set note='test' where department='ptaszarnia';
 get diagnostics total=row_count;
 if total<>0 then raise exception 'Foreign update was allowed'; end if;
 begin
   update public.profiles set departments=array['cites','ptaszarnia'] where id=x.staff;
   raise exception 'Staff could assign access';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.profiles set departments=array['ptaszarnia','cites'] where id=(select staff from dept_fixture);
set local role authenticated;
do $$
declare x record; foreign_name text;
begin
 select * into x from dept_fixture;
 select name into strict foreign_name from public.enclosures where department='ptaszarnia' limit 1;
 begin
   insert into public.collection(name,species_id,encl,department,created_by)
    values('Test '||gen_random_uuid(),x.species,foreign_name,'cites',x.staff);
   raise exception 'Cross-department link was allowed';
 exception when check_violation then null; end;
 insert into public.department_preferences(user_id,muted) values(x.staff,array['cites'])
 on conflict(user_id) do update set muted=excluded.muted;
 if exists(select from public.records where id=x.event) or exists(select from public.comments where id=x.comment_id)
  or exists(select from public.photos where owner_id=x.event) or exists(select from public.change_log where entity_id=x.event)
  then raise exception 'Hidden department leaked'; end if;
 update public.department_preferences set muted=array['cites','ptaszarnia'] where user_id=x.staff;
 if exists(select from public.enclosures) or not exists(select from public.species where id=x.species) then raise exception 'All-muted view failed'; end if;
end $$;
reset role;
update public.profiles set departments=array['cites'] where id=(select staff from dept_fixture);
set local role authenticated;
do $$ begin
 if not exists(select from public.records where id=(select event from dept_fixture)) then raise exception 'Single grant must override old filter'; end if;
end $$;
rollback;
