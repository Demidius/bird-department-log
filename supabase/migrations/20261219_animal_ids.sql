-- Animal identifiers and condition as real fields (owner's request, 19.12.2026, after Maciek's report: a new CITES animal had no place
-- for «nr ZIMS», «nr KW», «stan zwierzęcia», so the inventory report showed them empty).
--   zims  — ZIMS number;  kw — KW (intake book) number;  both for every animal of every department.
--   state — the animal's condition (stan zwierzęcia): typed in the card, or the latest «Ocena» (assessment scales) of the animal
--           copies its description here; state_at — when it was set (an older assessment never overwrites a newer one);
--           state_rec — the assessment it came from (null when typed by hand).
-- Moving the imported values (CITES spis): until now the report read them out of other fields —
--   «Nr ZIMS: X» / «ZIMS: X» in ring (and a «Nr ZIMS:» line in note) → zims, ring emptied when it held only that;
--   «- Nr kw: X» / «- KW X» / «- KW nr: X» at the end of the name (and a «Nr kw:» line in note) → kw (the name keeps it: names are unique per department
--   and records point to animals by name);
--   «Stan / uwagi:» note line — it held origins, chips, nicknames and a few conditions:
--     «chip - N» → chip;  «Przekazany przez X - Chip N» → origin «Przekazany przez X» + chip;  «"Imię"» → stays in note as «Imię: …»;
--     «bejbik», «bezłuski», «wyziębiony, zmiażdżony ogon» → state;  anything else (addresses, «z działu edukacji» …) → origin;
--   «Data w spisie:» → arrived when arrived is empty.
-- The moved note lines are removed; the other «… w spisie» lines stay (the report still falls back on them).
alter table public.collection add column if not exists zims text not null default '';
alter table public.collection add column if not exists kw text not null default '';
alter table public.collection add column if not exists state text not null default '';
alter table public.collection add column if not exists state_at timestamptz;
alter table public.collection add column if not exists state_rec uuid;
alter table public.collection drop constraint if exists collection_ids_len;
alter table public.collection add constraint collection_ids_len check (length(zims) <= 60 and length(kw) <= 60 and length(state) <= 500);
grant select, insert, update (zims, kw, state, state_at, state_rec) on public.collection to authenticated;
create index if not exists collection_zims on public.collection (lower(zims)) where zims <> '';
create index if not exists collection_kw on public.collection (lower(kw)) where kw <> '';

-- backup of what is changed (kept; drop by hand when the owner is happy)
create table if not exists app.collection_ids_backup as
  select id, name, ring, chip, origin, note, arrived, now() as saved_at from public.collection where false;
insert into app.collection_ids_backup
  select id, name, ring, chip, origin, note, arrived, now() from public.collection c
  where (c.ring ~* '^\s*(nr\s*)?zims\s*:?' or c.name ~* '\s-\s*(nr\s*)?kw\M\s*(nr\.?)?\s*:?\s*\S' or c.note ~* '(^|\n)\s*(nr zims|nr kw|stan / uwagi|data w spisie)\s*:')
    and not exists (select 1 from app.collection_ids_backup b where b.id = c.id);
revoke all on app.collection_ids_backup from public, anon, authenticated;

-- the move is not an edit anyone should be notified about
alter table public.collection disable trigger notify_queue;
with src as (
  select c.id,
    nullif(btrim(coalesce(substring(c.ring from '(?i)^\s*(?:nr\s*)?zims\M\s*(?:nr\.?)?\s*:?\s*(.+)$'), substring(c.note from '(?i)(?:^|\n)\s*nr zims\s*:\s*([^\n]*)'))), '') as z,
    nullif(btrim(coalesce(substring(c.name from '(?i)\s-\s*(?:nr\s*)?kw\M\s*(?:nr\.?)?\s*:?\s*(\S.*)$'), substring(c.note from '(?i)(?:^|\n)\s*nr kw\s*:\s*([^\n]*)'))), '') as k,
    nullif(btrim(substring(c.note from '(?i)(?:^|\n)\s*stan / uwagi\s*:\s*([^\n]*)')), '') as s,
    nullif(btrim(substring(c.note from '(?i)(?:^|\n)\s*data w spisie\s*:\s*(\d{4}-\d\d-\d\d)')), '') as d
  from public.collection c
), cls as (
  select src.*,
    case when s ~* '^chip\s*-\s*\d+$' then 'chip'
         when s ~* '^przekazany przez .+ - chip \d+$' then 'orgchip'
         when s ~ '^".+"$' then 'nick'
         when lower(s) in ('bejbik', 'bezłuski', 'wyziębiony, zmiażdżony ogon') then 'state'
         when s is not null then 'origin' end as kind
  from src
)
update public.collection c set
  zims = case when c.zims = '' and cls.z is not null then left(cls.z, 60) else c.zims end,
  kw = case when c.kw = '' and cls.k is not null then left(cls.k, 60) else c.kw end,
  ring = case when cls.z is not null and c.ring ~* '^\s*(nr\s*)?zims\s*:?' then '' else c.ring end,
  chip = case when coalesce(c.chip, '') = '' and cls.kind = 'chip' then substring(cls.s from '(\d+)$')
              when coalesce(c.chip, '') = '' and cls.kind = 'orgchip' then substring(cls.s from '(?i)chip (\d+)$') else c.chip end,
  origin = case when coalesce(c.origin, '') <> '' then c.origin
                when cls.kind = 'origin' then cls.s
                when cls.kind = 'orgchip' then substring(cls.s from '(?i)^(przekazany przez .+?) - chip \d+$') else c.origin end,
  state = case when c.state = '' and cls.kind = 'state' then cls.s else c.state end,
  state_at = case when c.state = '' and cls.kind = 'state' then now() else c.state_at end,
  arrived = coalesce(c.arrived, cls.d::date),
  note = btrim(regexp_replace(
           regexp_replace(c.note, '(?in)^\s*(nr zims|nr kw)\s*:[^\n]*\n?', '', 'g'),
           '(?in)^\s*stan / uwagi\s*:[^\n]*\n?',
           case when cls.kind = 'nick' then 'Imię: ' || btrim(cls.s, '"') || E'\n'
                when cls.kind = 'chip' and coalesce(c.chip, '') <> '' and c.chip <> substring(cls.s from '(\d+)$') then 'Chip (spis): ' || substring(cls.s from '(\d+)$') || E'\n'
                else '' end, 'g'), E'\n ')
from cls
where cls.id = c.id and (cls.z is not null or cls.k is not null or cls.s is not null or (c.arrived is null and cls.d is not null));
alter table public.collection enable trigger notify_queue;
