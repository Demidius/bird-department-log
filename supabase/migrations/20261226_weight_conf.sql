-- Reliability of a weighing (owner, 26.12.2026): study_entries.weight_conf 3 high, 2 medium, 1 low; null — not given, counts as high.
alter table public.study_entries add column if not exists weight_conf smallint;
alter table public.study_entries drop constraint if exists study_entries_weight_conf_check;
alter table public.study_entries add constraint study_entries_weight_conf_check check (weight_conf between 1 and 3);
