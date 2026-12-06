-- Notifications (push). See v2/js/notify.js and supabase/functions/notify.
-- notify_subs: what a user wants to be told about; push_devices: the user's devices and their push addresses.
-- Both: own rows only (user_id = auth.uid()), for any active account (viewers too). Nobody sees anyone else's.
-- notify_events: queue of changes (new record, edit, comment) filled by triggers; notify_sent: reminders already sent.
-- Both are for the Edge Function only (no access for app users). pg_cron calls the function every minute.
create table if not exists public.notify_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('task', 'an', 'pl', 'sp', 'rec', 'once')),
  target uuid,
  opts jsonb not null default '{}'::jsonb check (pg_column_size(opts) <= 2000),
  created_at timestamptz not null default now(),
  check (kind = 'once' or target is not null)
);
create unique index if not exists notify_subs_one on public.notify_subs (user_id, kind, target) where kind <> 'once';
create index if not exists notify_subs_target on public.notify_subs (target);

create table if not exists public.push_devices (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default '' check (length(label) <= 60),
  endpoint text check (endpoint is null or (endpoint ~ '^https://' and length(endpoint) <= 1000)),
  keys jsonb check (keys is null or pg_column_size(keys) <= 500),
  lang text not null default 'pl' check (lang in ('pl', 'ru', 'en')),
  enabled boolean not null default true,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists push_devices_user on public.push_devices (user_id);

alter table public.notify_subs enable row level security;
alter table public.push_devices enable row level security;
revoke all on public.notify_subs, public.push_devices from anon, authenticated;
grant select, insert, update, delete on public.notify_subs, public.push_devices to authenticated;
drop policy if exists notify_subs_own on public.notify_subs;
create policy notify_subs_own on public.notify_subs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select app.can_read()));
drop policy if exists push_devices_own on public.push_devices;
create policy push_devices_own on public.push_devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select app.can_read()));

create table if not exists public.notify_events (
  id bigint generated always as identity primary key,
  kind text not null,          -- rec (new record), edit (record / card changed), com (new comment)
  tbl text not null,           -- records, collection, enclosures, species, comments
  row_id uuid not null,
  actor uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.notify_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.notify_events enable row level security;
alter table public.notify_sent enable row level security;
revoke all on public.notify_events, public.notify_sent from anon, authenticated;
grant select, insert, update, delete on public.notify_subs, public.push_devices, public.notify_events, public.notify_sent to service_role;
-- the Edge Function reads the journal to work out reminders (read only; app users' access is unchanged)
grant select on public.records, public.collection, public.enclosures, public.species, public.comments to service_role;

-- the queue is filled only while someone has a subscription (cheap otherwise)
create or replace function app.notify_queue() returns trigger language plpgsql security definer set search_path = '' as $f$
declare k text; rid uuid;
begin
  if not exists (select 1 from public.notify_subs where kind in ('an', 'pl', 'sp', 'rec')) then return null; end if;
  if tg_table_name = 'comments' then k := 'com';
  elsif tg_op = 'INSERT' then k := 'rec';
  else k := 'edit'; end if;
  rid := new.id;
  if tg_op = 'UPDATE' and tg_table_name = 'records' then
    if new.f is not distinct from old.f and new.note is not distinct from old.note and new.event_at is not distinct from old.event_at then return null; end if;
  end if;
  insert into public.notify_events (kind, tbl, row_id, actor) values (k, tg_table_name, rid, auth.uid());
  return null;
end $f$;
revoke all on function app.notify_queue() from public, anon, authenticated;
drop trigger if exists notify_queue on public.records;
create trigger notify_queue after insert or update on public.records for each row execute function app.notify_queue();
drop trigger if exists notify_queue on public.comments;
create trigger notify_queue after insert on public.comments for each row execute function app.notify_queue();
drop trigger if exists notify_queue on public.collection;
create trigger notify_queue after update on public.collection for each row execute function app.notify_queue();
drop trigger if exists notify_queue on public.enclosures;
create trigger notify_queue after update on public.enclosures for each row execute function app.notify_queue();
drop trigger if exists notify_queue on public.species;
create trigger notify_queue after update on public.species for each row execute function app.notify_queue();

-- keys of the push server, kept in Vault ('notify_secret', 'vapid_public', 'vapid_private'); only the Edge Function (service role) reads them
create or replace function public.notify_keys() returns jsonb language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets where name in ('notify_secret', 'vapid_public', 'vapid_private');
$f$;
revoke all on function public.notify_keys() from public, anon, authenticated;
grant execute on function public.notify_keys() to service_role;

-- every minute: the Edge Function «notify» (reminders due now + queued changes). The shared secret lives in Vault ('notify_secret').
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create or replace function app.notify_tick() returns void language plpgsql security definer set search_path = '' as $f$
declare s text;
begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'notify_secret';
  if s is null then return; end if;
  perform net.http_post(url := 'https://nszeqgopzonpplfznaat.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s),
    body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 30000);
end $f$;
revoke all on function app.notify_tick() from public, anon, authenticated;
select cron.unschedule('notify-tick') where exists (select 1 from cron.job where jobname = 'notify-tick');
select cron.schedule('notify-tick', '* * * * *', 'select app.notify_tick()');
