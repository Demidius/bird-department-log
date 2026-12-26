-- Planned portions (owner, 26.12.2026): study_plans.amounts — a portion for each time, in the order of times; null — amount (one for all) or no portion.
alter table public.study_plans add column if not exists amounts numeric[];
alter table public.study_plans drop constraint if exists study_plans_amounts_check;
alter table public.study_plans add constraint study_plans_amounts_check check (amounts is null or
  (cardinality(amounts) = cardinality(times) and array_position(amounts, null) is null and 0 <= all (amounts) and 100000 >= all (amounts)));
