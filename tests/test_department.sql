-- The test department is isolated both ways. Everything is rolled back.
begin;
create temporary table tx as select gen_random_uuid() adm, gen_random_uuid() tester, gen_random_uuid() worker, gen_random_uuid() sp,
  gen_random_uuid() rpl, gen_random_uuid() ran, gen_random_uuid() rrec, gen_random_uuid() rnote, gen_random_uuid() rsub, gen_random_uuid() rphoto, gen_random_uuid() task;
grant select on tx to authenticated;
insert into auth.users(id, email) select unnest(array[adm, tester, worker]), gen_random_uuid() || '@t.invalid' from tx;
insert into public.profiles(id, login, display_name, role, departments, active) select adm, 'tx-adm', 'A', 'admin', array['ptaszarnia','cites'], true from tx
 union all select tester, 'tx-tester', 'T', 'staff', array['ptaszarnia'], true from tx union all select worker, 'tx-worker', 'W', 'staff', array['ptaszarnia'], true from tx;
insert into public.species(id, latin, name_pl) select sp, 'Testus isolatus ' || sp, 'Testus' from tx;
insert into public.enclosures(id, name, kind, department) select rpl, 'TX place', 'aviary', 'ptaszarnia' from tx;
insert into public.collection(id, name, species_id, encl, department) select ran, 'TX bird', sp, 'TX place', 'ptaszarnia' from tx;
insert into public.records(id, type, bird, species_id, event_at, f, department) select rrec, 'obs', 'TX bird', sp, now(), '{}', 'ptaszarnia' from tx;
insert into public.my_notes(id, created_by, note) select rnote, tester, 'real' from tx;
insert into public.notify_subs(id, user_id, created_by, kind, target, opts) select rsub, tester, tester, 'an', ran, '{}' from tx;
insert into public.photos(id, owner_type, owner_id, path) select rphoto, 'species', sp, adm || '/' || rphoto || '.jpg' from tx;
insert into storage.objects(bucket_id, name) select 'journal-photos', adm || '/' || rphoto || '.jpg' from tx;
insert into public.feedback_tasks(id, created_by, body, kind) select task, adm, 'x', 'idea' from tx;
insert into public.account_passwords(user_id, password) select worker, 'secret-secret' from tx;
insert into public.app_settings(key, value) values ('txkey', '{}');
create temporary table logs as select count(*) n from public.change_log; grant select on logs to authenticated;
update public.profiles set test_mode = true where id in (select unnest(array[adm, tester]) from tx);

create function pg_temp.denied(q text) returns void language plpgsql as $$ declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when insufficient_privilege or check_violation then return; end;
  if n > 0 then raise exception 'ALLOWED: %', q; end if;
end $$;
create function pg_temp.empty(q text) returns void language plpgsql as $$ declare n int; begin
  execute 'select count(*) from (' || q || ') z' into n; if n > 0 then raise exception 'VISIBLE (%): %', n, q; end if;
end $$;

-- the same checks for a staff tester and for an admin in the test mode
do $$ declare who uuid; x record; t text; a uuid; p uuid; r uuid; begin
 select * into x from tx;
 foreach who in array array[x.tester, x.adm] loop
  perform set_config('request.jwt.claim.sub', who::text, true); set local role authenticated;
  foreach t in array array['collection','enclosures','records','drugs'] loop perform pg_temp.empty('select from public.' || t || ' where department <> ''test'''); end loop;
  foreach t in array array['change_log','feedback_tasks','feedback_comments','report_subs','account_passwords','birds','bird_events'] loop perform pg_temp.empty('select from public.' || t); end loop;
  perform pg_temp.empty('select from public.profiles where not test_mode');
  perform pg_temp.empty(format('select from public.my_notes where id = %L', x.rnote));
  perform pg_temp.empty(format('select from public.notify_subs where id = %L', x.rsub));
  perform pg_temp.empty('select from public.photos where department <> ''test''');
  if not exists (select from public.species where id = x.sp) then raise exception 'species must stay readable'; end if;
  perform pg_temp.denied(format('update public.species set note = ''broken'' where id = %L', x.sp));
  perform pg_temp.denied(format('delete from public.species where id = %L', x.sp));
  perform pg_temp.denied(format('insert into public.species(latin, name_pl, created_by) values (''Novus'', ''N'', %L)', who));
  perform pg_temp.denied(format('update public.photos set pos = ''{"x":1,"y":1,"z":1}'' where id = %L', x.rphoto));
  perform pg_temp.denied(format('delete from public.photos where id = %L', x.rphoto));
  perform pg_temp.denied(format('delete from storage.objects where name like ''%%%s%%''', x.rphoto));
  perform pg_temp.denied(format('insert into public.photos(owner_type, owner_id, path, created_by) values (''species'', %L, ''%s/%s.jpg'', %L)', x.sp, who, gen_random_uuid(), who));
  perform pg_temp.denied('update public.app_settings set value = ''{"a":1}'' where key = ''txkey''');
  perform pg_temp.denied('delete from public.app_settings where key = ''txkey''');
  perform pg_temp.denied(format('update public.profiles set test_mode = false where id = %L', who));
  perform pg_temp.denied(format('insert into public.feedback_tasks(body, kind) values (''x'', ''idea'')'));
  perform pg_temp.denied(format('insert into public.enclosures(name, kind, department, created_by) values (''TX2'', ''aviary'', ''ptaszarnia'', %L)', who));
  perform pg_temp.denied(format('insert into public.enclosures(name, kind, parent_id, created_by) values (''TX3'', ''aviary'', %L, %L)', x.rpl, who));
  perform pg_temp.denied(format('insert into public.records(type, bird, event_at, f, department, created_by) values (''obs'', ''TX bird'', now(), ''{}'', ''ptaszarnia'', %L)', who));
  perform pg_temp.denied(format('insert into public.comments(record_id, body, created_by) values (%L, ''x'', %L)', x.rrec, who));
  perform pg_temp.denied(format('insert into public.notify_subs(user_id, created_by, kind, target, opts) values (%L, %L, ''rec'', %L, ''{}'')', x.worker, who, x.rrec));
  -- the department itself works, even with the names of real cards
  p := gen_random_uuid(); a := gen_random_uuid(); r := gen_random_uuid();
  insert into public.enclosures(id, name, kind, created_by) values (p, 'TX place', 'aviary', who);
  insert into public.collection(id, name, species_id, encl, created_by) values (a, 'TX bird', x.sp, 'TX place', who);
  insert into public.records(id, type, bird, species_id, event_at, f, created_by) values (r, 'obs', 'TX bird', x.sp, now(), '{}', who);
  insert into public.comments(record_id, body, created_by) values (r, 'test', who);
  insert into public.photos(owner_type, owner_id, path, created_by) values ('bird', a, who || '/' || a || '.jpg', who);
  insert into public.my_notes(created_by, note) values (who, 'test note');
  update public.collection set name = 'TX renamed' where id = a;
  update public.enclosures set name = 'TX place 2' where id = p;
  if (select department from public.collection where id = a) <> 'test' or (select bird from public.records where id = r) <> 'TX renamed'
    or (select encl from public.collection where id = a) <> 'TX place 2' then raise exception 'test department does not work'; end if;
  reset role;
  if (select name from public.collection where id = x.ran) <> 'TX bird' or (select encl from public.collection where id = x.ran) <> 'TX place'
    or (select bird from public.records where id = x.rrec) <> 'TX bird' then raise exception 'a real card changed'; end if;
  delete from public.records where id = r; delete from public.collection where id = a; delete from public.enclosures where id = p;
 end loop;
 if (select count(*) from public.change_log) <> (select n from logs) then raise exception 'the change log got test rows'; end if;
 -- the other side: a normal account, and the admin back in the normal mode, never see the test department
 insert into public.enclosures(name, kind, department) values ('TX hidden', 'aviary', 'test');
 update public.profiles set test_mode = false where id in (x.adm, x.tester);
 foreach who in array array[x.worker, x.adm, x.tester] loop
  perform set_config('request.jwt.claim.sub', who::text, true); set local role authenticated;
  foreach t in array array['collection','enclosures','records','drugs','photos'] loop perform pg_temp.empty('select from public.' || t || ' where department = ''test'''); end loop;
  perform pg_temp.empty('select from public.my_notes where test');
  if not exists (select from public.records where id = x.rrec) then raise exception 'real data must come back'; end if;
  perform pg_temp.denied(format('insert into public.enclosures(name, kind, department, created_by) values (''TX4'', ''aviary'', ''test'', %L)', who));
  reset role;
 end loop;
 perform set_config('request.jwt.claim.sub', x.tester::text, true); set local role authenticated;
 if not exists (select from public.my_notes where id = x.rnote) or not exists (select from public.notify_subs where id = x.rsub) then raise exception 'own notes must come back'; end if;
 reset role;
end $$;
select 'test department: OK' as result;
rollback;
