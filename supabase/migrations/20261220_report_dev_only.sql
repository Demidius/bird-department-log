-- A report may contain only «Zmiany w aplikacji» (or only «Spis zwierząt») without journal categories.
alter table public.report_subs drop constraint report_subs_kinds_check;
alter table public.report_subs add constraint report_subs_kinds_check check (
  (cardinality(kinds) > 0 or include_dev or include_inventory)
  and kinds <@ array['health','move','obs','breed','feed','keep','dept']::text[]);
