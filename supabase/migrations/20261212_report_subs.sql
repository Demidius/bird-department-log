-- E-mail reports of the journal (v2/js/reports.js, Edge Function «report»). Only admins see and change them.
-- pg_cron calls the function every hour; it sends each active report at its hour (Europe/Warsaw) for the finished period
-- and writes last_sent / last_count / last_error. Gmail address and app password: Edge Function secrets GMAIL_USER, GMAIL_APP_PASSWORD.
create table if not exists public.report_subs (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 254),
  departments text[] not null check (cardinality(departments) > 0 and departments <@ array['ptaszarnia', 'cites']),
  kinds text[] not null check (cardinality(kinds) > 0 and kinds <@ array['health', 'move', 'obs', 'breed', 'feed', 'keep', 'dept']),
  freq text not null default 'day' check (freq in ('day', 'week', 'month')),
  weekday smallint check (weekday between 0 and 6),
  month_day smallint check (month_day between 1 and 28),
  hour smallint not null default 7 check (hour between 0 and 23),
  lang text not null default 'pl' check (lang in ('pl', 'ru', 'en')),
  active boolean not null default true,
  last_sent timestamptz, last_count integer, last_error text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (freq <> 'week' or weekday is not null),
  check (freq <> 'month' or month_day is not null)
);
alter table public.report_subs enable row level security;
revoke all on public.report_subs from anon, authenticated;
grant select, insert, delete on public.report_subs to authenticated;
grant update (email, departments, kinds, freq, weekday, month_day, hour, lang, active) on public.report_subs to authenticated;
grant all on public.report_subs to service_role;
drop policy if exists report_subs_admin on public.report_subs;
create policy report_subs_admin on public.report_subs for all to authenticated using ((select app.is_admin())) with check ((select app.is_admin()));

-- every hour (minute 7): the Edge Function «report»; the shared secret is the same Vault 'notify_secret' as for notify
create or replace function app.report_tick() returns void language plpgsql security definer set search_path = '' as $f$
declare s text;
begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'notify_secret';
  if s is null then return; end if;
  perform net.http_post(url := 'https://nszeqgopzonpplfznaat.supabase.co/functions/v1/report',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s),
    body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 60000);
end $f$;
revoke all on function app.report_tick() from public, anon, authenticated;
select cron.unschedule('report-tick') where exists (select 1 from cron.job where jobname = 'report-tick');
select cron.schedule('report-tick', '7 * * * *', 'select app.report_tick()');
