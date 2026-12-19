-- Отчёты: галочка «Zmiany w aplikacji»; заметки разработки на трёх языках.
alter table public.report_subs add column if not exists include_dev boolean not null default false;
grant update (include_dev) on public.report_subs to authenticated;

create or replace function app.ai_dev(pl text, ru text, en text) returns text
language sql set search_path = '' as $$
  insert into public.change_log (kind, entity, action, summary, extra)
  values ('dev', 'app', 'note', pl, jsonb_build_object('pl', pl, 'ru', ru, 'en', en))
  returning 'v' || ver
$$;
revoke all on function app.ai_dev(text, text, text) from public, anon, authenticated;
