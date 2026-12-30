// Builds an empty database from supabase/schema.sql in memory (PGlite, no server) and compares the number of objects.
// npm i --no-save @electric-sql/pglite && node tools/schema_check.mjs
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {PGlite} = await import(pathToFileURL(createRequire(process.env.PGLITE_FROM || import.meta.url).resolve('@electric-sql/pglite')).href);
const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'), db = new PGlite();
// what Supabase itself provides
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage; create schema extensions; create schema net; create schema vault;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create function auth.role() returns text language sql stable as $$ select ''::text $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create function storage.extension(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(name), '.', 1)) $$;
create function storage.filename(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(name), '/', 1)) $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key, bucket_id text, name text, owner uuid, owner_id text, metadata jsonb, version text, created_at timestamptz, updated_at timestamptz); alter table storage.objects enable row level security;
create publication supabase_realtime;`);
try { await db.exec(sql); } catch (e) { const at = +e.position || 0; console.error('FAIL', e.message, '\n' + (at ? sql.slice(Math.max(0, at - 200), at + 200) : '')); process.exit(1); }
const n = async q => (await db.query(q)).rows[0].n, count = re => (sql.match(re) || []).length;
const got = {tables: await n("select count(*)::int n from pg_tables where schemaname in ('public','app')"), policies: await n('select count(*)::int n from pg_policies'),
  functions: await n("select count(*)::int n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public','app')")};
const want = {tables: count(/^create table /gm), policies: count(/^create policy /gm), functions: count(/^CREATE OR REPLACE FUNCTION /gm)};
console.log(got); if (JSON.stringify(got) !== JSON.stringify(want)) { console.error('expected', want); process.exit(1); }
console.log('OK, the schema builds from nothing');

// private notes: the author and the chosen people only, admins included in «nobody else»
const U = {author: 1, guest: 2, admin: 3, tester: 4}, uid = k => `00000000-0000-0000-0000-00000000000${U[k]}`;
for (const k in U) await db.exec(`insert into auth.users (id, email) values ('${uid(k)}', '${k}@x');
  insert into public.profiles (id, login, role, departments, test_mode) values ('${uid(k)}', '${k}', '${k === 'admin' ? 'admin' : 'staff'}', '{ptaszarnia}', ${k === 'tester'});`);
const as = async (k, q) => { await db.exec(`set test.uid = '${uid(k)}'; set role authenticated;`); try { return await db.query(q); } catch (e) { return {error: e.message, rows: [], affectedRows: 0}; } finally { await db.exec('reset role'); } };
const id = (await as('author', `insert into public.my_notes (f, note, shared_with) values ('{"k":"dept","rem":"2000-01-01"}', 'x', array['${uid('guest')}','${uid('tester')}']::uuid[]) returning id`)).rows[0]?.id;
const res = {};
for (const k in U) res[k] = {sees: (await as(k, `select 1 from public.my_notes where id = '${id}'`)).rows.length, changes: k === 'author' ? '-' : (await as(k, `update public.my_notes set note = 'y' where id = '${id}'`)).affectedRows,
  deletes: k === 'author' ? '-' : (await as(k, `delete from public.my_notes where id = '${id}'`)).affectedRows, done: !(await as(k, `select public.my_note_remind('${id}', true)`)).error};
console.table(res);
const need = {author: {sees: 1, changes: '-', deletes: '-', done: true}, guest: {sees: 1, changes: 0, deletes: 0, done: true}, admin: {sees: 0, changes: 0, deletes: 0, done: false}, tester: {sees: 0, changes: 0, deletes: 0, done: false}};
if (JSON.stringify(res) !== JSON.stringify(need)) { console.error('Private notes: access is not as expected'); process.exit(1); }
console.log('OK, private notes are closed to everyone else');

// New species groups: validate the migration against the previous definition, then
// exercise both new values via the real AI API in this disposable database.
await db.exec("set test.uid = ''");
const fn = async sig => (await db.query("select pg_get_functiondef($1::regprocedure) as definition", [sig])).rows[0].definition;
const prevGroups = (await fn('app._ai_species(jsonb)')).replace("not in ('bird','mammal','reptile','amphibian','fish','invertebrate')", "not in ('bird','mammal','reptile','invertebrate')").replace('group: bird, mammal, reptile, amphibian, fish or invertebrate', 'group: bird, mammal, reptile or invertebrate');
const prevGaps = (await fn('app.ai_ls(text)')).replace("case coalesce(s.info->>'group','bird') when 'bird' then 'incub_days' when 'mammal' then 'gest_days' end", "case when coalesce(s.info->>'group','bird') = 'bird' then 'incub_days' else 'gest_days' end");
await db.exec(prevGroups);
await db.exec(prevGaps);
const groupsMigration = readFileSync(new URL('../supabase/migrations/20261230_amphibian_fish_groups.sql', import.meta.url), 'utf8');
await db.exec(groupsMigration);
await db.exec(groupsMigration); // safe to run again
const inputs = [{latin:'Test Amphibian',group:'amphibian'}, {latin:'Test Fish',group:'fish'}];
const groups = (await db.query('select app.ai_species($1::jsonb) as result', [JSON.stringify(inputs)])).rows[0].result;
if (groups.saved !== true || groups.added.length !== 2 || groups.errors.length !== 0) throw Error(JSON.stringify(groups));
const invalid = (await db.query('select app.ai_species($1::jsonb) as result', [JSON.stringify({latin:'Test Invalid',group:'unknown'})])).rows[0].result;
if (invalid.saved !== false || invalid.errors.length !== 1) throw Error(JSON.stringify(invalid));
const stored = (await db.query("select latin, info->>'group' as grp from public.species where latin like 'Test %' order by latin")).rows;
if (JSON.stringify(stored) !== JSON.stringify([{latin:'Test Amphibian',grp:'amphibian'}, {latin:'Test Fish',grp:'fish'}])) throw Error(JSON.stringify(stored));
const gaps = (await db.query("select app.ai_ls('gaps') as result")).rows[0].result;
for (const line of gaps.split('\n').filter(l => l.startsWith('Test '))) {
  if (/gest_days|fledge_days/.test(line)) throw Error(line);
}
console.log('OK, amphibian and fish API accepts and persists new groups; invalid group rejected');
