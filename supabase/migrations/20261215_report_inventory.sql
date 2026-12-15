alter table public.report_subs add column if not exists include_inventory boolean not null default false;
grant update (include_inventory) on public.report_subs to authenticated;

-- Private objects. The report function signs one snapshot per delivery.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('report-inventory', 'report-inventory', false,
  array['application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;
