-- The whole schema of the live database: tables, functions, policies, rights. Written by tools/schema_dump.py, do not edit.
-- For reading and for building an empty database; the data and the accounts are only in the backup.
-- Change the database with a migration in supabase/migrations/, apply it, then write this file again (docs/db.md).
-- Not here: the extensions, the cron jobs (notify-tick every minute, report-tick every hour) and the keys in Vault.

create schema if not exists app;
set check_function_bodies = off;


-- ===== Functions =====

CREATE OR REPLACE FUNCTION app._ai_collection(items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rep jsonb := '{"added":[],"updated":[],"same":[],"errors":[]}';
  it jsonb; k text; v jsonb; b public.collection; sp public.species; nm text; base text; rp boolean; n int := 0; i int;
  pat jsonb; setv jsonb; lk jsonb; kept text[]; lkd text[]; pid uuid; ids jsonb; g jsonb;
begin
  if jsonb_typeof(items) = 'object' then items := jsonb_build_array(items); end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items: JSON array expected'; end if;
  for it in select * from jsonb_array_elements(items) loop
    n := n + 1; nm := btrim(coalesce(it->>'name', ''));
    begin
      rp := coalesce((it->>'replace')::boolean, false); pat := '{}'; sp := null;
      for k, v in select * from jsonb_each(it - 'name' - 'replace') loop
        if k = 'species' then
          select * into sp from public.species where lower(btrim(latin)) = lower(btrim(v #>> '{}'));
          if not found then raise exception 'species "%" not found (add it with app.ai_species first)', v #>> '{}'; end if;
          pat := pat || jsonb_build_object('species_id', sp.id);
        elsif k = 'sex' then
          if coalesce(v #>> '{}', '') not in ('m','f','') then raise exception 'sex: "m", "f" or ""'; end if;
          pat := pat || jsonb_build_object(k, v);
        elsif k = 'status' then
          if coalesce(v #>> '{}', '') not in ('active','out') then raise exception 'status: active or out'; end if;
          pat := pat || jsonb_build_object(k, v);
        elsif k in ('born','arrived') then
          if coalesce(v #>> '{}', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception '%: YYYY-MM-DD', k; end if;
          perform (v #>> '{}')::date;
          pat := pat || jsonb_build_object(k, v);
        elsif k in ('ring','chip','origin','note') then
          if jsonb_typeof(v) not in ('string','number') then raise exception '%: must be text', k; end if;
          pat := pat || jsonb_build_object(k, btrim(v #>> '{}'));
        elsif k = 'encl' then
          select name into base from public.enclosures where department <> 'test' and lower(btrim(name)) = lower(btrim(v #>> '{}'));
          if base is null then raise exception 'place "%" not found (add it with app.ai_enclosures first)', v #>> '{}'; end if;
          pat := pat || jsonb_build_object('encl', base); base := null;
        elsif k = 'grp' then
          if jsonb_typeof(v) <> 'object' or exists (select 1 from jsonb_each(v) x where not (
               (x.key in ('m','f','u','j') and x.value::text ~ '^\d+$')
            or (x.key = 'unk' and x.value = 'true'::jsonb)
            or (x.key = 'about' and jsonb_typeof(x.value) = 'string' and char_length(x.value #>> '{}') <= 40)))
            then raise exception 'grp: {"m","f","u","j"} whole numbers; "unk": true if the exact count is not known; "about": text up to 40 chars'; end if;
          g := jsonb_build_object('m', coalesce((v->>'m')::int, 0), 'f', coalesce((v->>'f')::int, 0), 'u', coalesce((v->>'u')::int, 0), 'j', coalesce((v->>'j')::int, 0));
          if v ? 'unk' then
            g := jsonb_build_object('m', 0, 'f', 0, 'u', 0, 'j', 0, 'unk', true) || case when coalesce(btrim(v->>'about'), '') <> '' then jsonb_build_object('about', btrim(v->>'about')) else '{}'::jsonb end;
          elsif (g->>'m')::int + (g->>'f')::int + (g->>'u')::int + (g->>'j')::int = 0 then raise exception 'grp: total is 0 (or "unk": true)'; end if;
          pat := pat || jsonb_build_object('grp', g);
        elsif k = 'parents' then
          if jsonb_typeof(v) <> 'array' then raise exception 'parents: list of names'; end if;
          ids := '[]';
          for i in 0 .. jsonb_array_length(v) - 1 loop
            select id into pid from public.collection where department <> 'test' and lower(btrim(name)) = lower(btrim(v->>i));
            if pid is null then raise exception 'parent "%" not found', v->>i; end if;
            ids := ids || to_jsonb(pid::text);
          end loop;
          pat := pat || jsonb_build_object('parents', ids);
        elsif k = 'names' then pat := pat || jsonb_build_object('names', app._ai_names(v));
        else raise exception 'unknown field "%"', k;
        end if;
      end loop;
      if pat ? 'grp' and (coalesce(pat->>'sex','') <> '' or coalesce(pat->>'ring','') <> '' or coalesce(pat->>'chip','') <> '') then
        raise exception 'a group has no sex, ring or chip'; end if;

      if nm <> '' then select * into b from public.collection where department <> 'test' and lower(btrim(name)) = lower(nm); end if;
      if nm = '' or not found then
        if sp.id is null then raise exception 'species is required for a new animal'; end if;
        if nm = '' then
          base := coalesce(nullif(sp.name_pl, ''), nullif(sp.name_en, ''), nullif(sp.name_ru, ''), sp.latin);
          nm := base || case when pat ? 'grp' then ' — grupa' when coalesce(pat->>'ring', '') <> '' then ' ' || (pat->>'ring') else '' end;
          i := 2;
          while exists (select 1 from public.collection where department <> 'test' and lower(btrim(name)) = lower(nm)) loop
            nm := base || case when pat ? 'grp' then ' — grupa' else '' end || ' ' || i; i := i + 1;
          end loop;
        end if;
        insert into public.collection (name, species_id, sex, ring, chip, born, arrived, origin, encl, encl_at, status, note, grp, parents, names)
        values (nm, sp.id, coalesce(pat->>'sex', ''), coalesce(pat->>'ring', ''), coalesce(pat->>'chip', ''), (pat->>'born')::date, (pat->>'arrived')::date,
                coalesce(pat->>'origin', ''), coalesce(pat->>'encl', ''), case when coalesce(pat->>'encl', '') <> '' then now() end,
                coalesce(pat->>'status', 'active'), coalesce(pat->>'note', ''), pat->'grp', coalesce(pat->'parents', '[]'), coalesce(pat->'names', '[]'));
        rep := app._ai_rep(rep, 'added', to_jsonb(nm));
      else
        lk := coalesce(b.locked, '[]'); setv := '{}'; kept := '{}'; lkd := '{}';
        for k, v in select * from jsonb_each(pat) loop
          if to_jsonb(b)->k = v then continue; end if;
          if lk ? '*' or lk ? k then lkd := lkd || k;
          elsif rp or app._ai_empty(to_jsonb(b)->k) then setv := setv || jsonb_build_object(k, v);
          else kept := kept || k; end if;
        end loop;
        if setv = '{}'::jsonb then
          rep := app._ai_rep(rep, 'same', jsonb_strip_nulls(jsonb_build_object('name', nm,
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        else
          update public.collection set
            species_id = coalesce((setv->>'species_id')::uuid, species_id), sex = coalesce(setv->>'sex', sex), ring = coalesce(setv->>'ring', ring),
            chip = coalesce(setv->>'chip', chip), born = coalesce((setv->>'born')::date, born), arrived = coalesce((setv->>'arrived')::date, arrived),
            origin = coalesce(setv->>'origin', origin), encl = coalesce(setv->>'encl', encl),
            encl_at = case when setv ? 'encl' then now() else encl_at end, status = coalesce(setv->>'status', status),
            note = coalesce(setv->>'note', note), grp = coalesce(setv->'grp', grp), parents = coalesce(setv->'parents', parents), names = coalesce(setv->'names', names)
          where id = b.id;
          rep := app._ai_rep(rep, 'updated', jsonb_strip_nulls(jsonb_build_object('name', nm,
                 'set', (select jsonb_agg(x) from jsonb_object_keys(setv) x),
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        end if;
      end if;
    exception when others then
      rep := app._ai_rep(rep, 'errors', jsonb_build_object('n', n, 'item', nullif(coalesce(nullif(nm, ''), it->>'species'), ''), 'error', sqlerrm));
    end;
  end loop;
  return rep;
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_empty(v jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select v is null or v = 'null'::jsonb or v = '""'::jsonb or v = '{}'::jsonb or v = '[]'::jsonb
    or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
    or (jsonb_typeof(v) = 'object' and (v ? 'ru' or v ? 'pl' or v ? 'en')
        and btrim(coalesce(v->>'pl','') || coalesce(v->>'en','') || coalesce(v->>'ru','')) = '')
$function$
;
CREATE OR REPLACE FUNCTION app._ai_enclosures(items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rep jsonb := '{"added":[],"updated":[],"same":[],"errors":[]}';
  kinds constant text[] := array['building','aviary','enclosure','cage','incubator','brooder','room','quarantine','pond','other'];
  it jsonb; k text; v jsonb; e public.enclosures; nm text; rp boolean; n int := 0;
  pat jsonb; setv jsonb; lk jsonb; kept text[]; lkd text[]; pid uuid;
begin
  if jsonb_typeof(items) = 'object' then items := jsonb_build_array(items); end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items: JSON array expected'; end if;
  for it in select * from jsonb_array_elements(items) loop
    n := n + 1; nm := btrim(coalesce(it->>'name', ''));
    begin
      if nm = '' then raise exception 'name is required'; end if;
      rp := coalesce((it->>'replace')::boolean, false); pat := '{}';
      for k, v in select * from jsonb_each(it - 'name' - 'replace') loop
        if k = 'kind' then
          if coalesce(v #>> '{}', '') <> all(kinds) then raise exception 'kind: %', array_to_string(kinds, ' '); end if;
          pat := pat || jsonb_build_object('kind', v);
        elsif k = 'parent' then
          select id into pid from public.enclosures where department <> 'test' and lower(btrim(name)) = lower(btrim(v #>> '{}'));
          if pid is null then raise exception 'parent "%" not found (add it earlier in the list)', v #>> '{}'; end if;
          pat := pat || jsonb_build_object('parent_id', pid);
        elsif k in ('area','size','note') then
          if jsonb_typeof(v) not in ('string','number') then raise exception '%: must be text', k; end if;
          pat := pat || jsonb_build_object(k, btrim(v #>> '{}'));
        elsif k = 'capacity' then
          if v::text !~ '^\d+$' or v::text::int not between 1 and 10000 then raise exception 'capacity: whole number 1–10000'; end if;
          pat := pat || jsonb_build_object(k, v);
        elsif k = 'active' then
          if jsonb_typeof(v) <> 'boolean' then raise exception 'active: true or false'; end if;
          pat := pat || jsonb_build_object(k, v);
        elsif k = 'names' then pat := pat || jsonb_build_object('names', app._ai_names(v));
        else raise exception 'unknown field "%"', k;
        end if;
      end loop;

      select * into e from public.enclosures where department <> 'test' and lower(btrim(name)) = lower(nm);
      if not found then
        insert into public.enclosures (name, kind, parent_id, area, size, capacity, note, active, names)
        values (nm, coalesce(pat->>'kind', 'enclosure'), (pat->>'parent_id')::uuid, coalesce(pat->>'area', ''), coalesce(pat->>'size', ''),
                (pat->>'capacity')::int, coalesce(pat->>'note', ''), coalesce((pat->>'active')::boolean, true), coalesce(pat->'names', '[]'));
        rep := app._ai_rep(rep, 'added', to_jsonb(nm));
      else
        lk := coalesce(e.locked, '[]'); setv := '{}'; kept := '{}'; lkd := '{}';
        for k, v in select * from jsonb_each(pat) loop
          if to_jsonb(e)->k = v then continue; end if;
          if lk ? '*' or lk ? k then lkd := lkd || k;
          elsif rp or app._ai_empty(to_jsonb(e)->k) or (k = 'kind' and e.kind = 'enclosure') then setv := setv || jsonb_build_object(k, v);
          else kept := kept || k; end if;
        end loop;
        if setv = '{}'::jsonb then
          rep := app._ai_rep(rep, 'same', jsonb_strip_nulls(jsonb_build_object('name', nm,
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        else
          update public.enclosures set
            kind = coalesce(setv->>'kind', kind), parent_id = case when setv ? 'parent_id' then (setv->>'parent_id')::uuid else parent_id end,
            area = coalesce(setv->>'area', area), size = coalesce(setv->>'size', size),
            capacity = case when setv ? 'capacity' then (setv->>'capacity')::int else capacity end,
            note = coalesce(setv->>'note', note), active = coalesce((setv->>'active')::boolean, active), names = coalesce(setv->'names', names)
          where id = e.id;
          rep := app._ai_rep(rep, 'updated', jsonb_strip_nulls(jsonb_build_object('name', nm,
                 'set', (select jsonb_agg(x) from jsonb_object_keys(setv) x),
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        end if;
      end if;
    exception when others then
      rep := app._ai_rep(rep, 'errors', jsonb_build_object('n', n, 'item', nullif(nm, ''), 'error', sqlerrm));
    end;
  end loop;
  return rep;
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_finish(rep jsonb, dry boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if dry or jsonb_array_length(rep->'errors') > 0 then
    raise exception using errcode = 'ZZ001', message = 'rollback', detail = rep::text;
  end if;
  return rep;
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_names(v jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare r jsonb := '[]'; l text; x jsonb;
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'names: {"pl","en","ru"}'; end if;
  for l, x in select * from jsonb_each(v) loop
    if l not in ('pl','en','ru') then raise exception 'names: unknown language "%"', l; end if;
    if btrim(coalesce(x #>> '{}', '')) <> '' then r := r || jsonb_build_array(jsonb_build_object('l', l, 'v', btrim(x #>> '{}'))); end if;
  end loop;
  return r;
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_photo(v jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare f text; c text;
begin
  if jsonb_typeof(v) = 'string' then v := jsonb_build_object('file', v); end if;
  if jsonb_typeof(v) <> 'object' then raise exception 'photo: file name or object'; end if;
  if v ? 'file' then
    f := replace(regexp_replace(btrim(v->>'file'), '^(File|Plik|Файл):', '', 'i'), ' ', '_');
    if f = '' then raise exception 'photo: empty file name'; end if;
    c := coalesce(nullif(btrim(v->>'credit'), ''), 'Wikimedia Commons');
    return jsonb_build_object(
      'src',   'https://commons.wikimedia.org/wiki/Special:FilePath/' || f || '?width=960',
      'thumb', 'https://commons.wikimedia.org/wiki/Special:FilePath/' || f || '?width=330',
      'page',  'https://commons.wikimedia.org/wiki/File:' || f,
      'credit', c);
  end if;
  if coalesce(v->>'src', '') !~ '^https://' then raise exception 'photo: "file" or https "src" required'; end if;
  return jsonb_strip_nulls(jsonb_build_object('src', v->>'src', 'thumb', coalesce(v->>'thumb', v->>'src'), 'page', v->>'page', 'credit', coalesce(v->>'credit', 'Wikimedia Commons')));
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_rep(rep jsonb, part text, x jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ select jsonb_set(rep, array[part], (rep->part) || jsonb_build_array(x)) $function$
;
CREATE OR REPLACE FUNCTION app._ai_species(items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rep jsonb := '{"added":[],"updated":[],"same":[],"errors":[]}';
  trk constant text[] := array['size','life','order','family','range','habitat','diet_wild','behaviour','breeding','diet_zoo','husbandry','health','sex'];
  col_map constant jsonb := '{"pl":"name_pl","en":"name_en","ru":"name_ru","note":"note"}';
  it jsonb; k text; v jsonb; s public.species; lat text; rp boolean; n int := 0;
  cols jsonb; patch jsonb; setc jsonb; seti jsonb; lk jsonb; kept text[]; lkd text[]; c text;
begin
  if jsonb_typeof(items) = 'object' then items := jsonb_build_array(items); end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items: JSON array expected'; end if;
  for it in select * from jsonb_array_elements(items) loop
    n := n + 1; lat := btrim(coalesce(it->>'latin', ''));
    begin
      if lat = '' then raise exception 'latin is required'; end if;
      rp := coalesce((it->>'replace')::boolean, false); cols := '{}'; patch := '{}';
      for k, v in select * from jsonb_each(it - 'latin' - 'replace') loop
        if col_map ? k then
          if jsonb_typeof(v) <> 'string' then raise exception '%: must be text', k; end if;
          cols := cols || jsonb_build_object(col_map->>k, btrim(v #>> '{}'));
        elsif k = any(trk) then patch := patch || jsonb_build_object(k, app._ai_tr(v, k));
        elsif k in ('incub_days','fledge_days','gest_days') then
          if jsonb_typeof(v) <> 'number' or v::text !~ '^\d+$' or v::text::int not between 1 and 400 then
            raise exception '%: whole number of days 1–400', k; end if;
          patch := patch || jsonb_build_object(k, v);
        elsif k = 'iucn' then
          if coalesce(v #>> '{}', '') <> all(array['LC','NT','VU','EN','CR','EW','DD']) then raise exception 'iucn: LC NT VU EN CR EW DD'; end if;
          patch := patch || jsonb_build_object(k, v);
        elsif k = 'group' then
          if coalesce(v #>> '{}', '') not in ('bird','mammal','reptile','amphibian','fish','invertebrate') then raise exception 'group: bird, mammal, reptile, amphibian, fish or invertebrate'; end if;
          patch := patch || jsonb_build_object(k, v);
        elsif k = 'mature_years' then
          if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric not between 0.1 and 100 then raise exception 'mature_years: number of years 0.1–100'; end if;
          patch := patch || jsonb_build_object(k, v);
        elsif k in ('cites','syn','incub_range') then
          if jsonb_typeof(v) <> 'string' then raise exception '%: must be text', k; end if;
          patch := patch || jsonb_build_object(k, btrim(v #>> '{}'));
        elsif k = 'photo' then patch := patch || jsonb_build_object('photo', app._ai_photo(v));
                                                                                      elsif k = 'sources' then
                                                                                                if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) = 0 or jsonb_array_length(v) > 30 or exists (select 1 from jsonb_array_elements(v) x where
                                                                                                               jsonb_typeof(x) <> 'object' or exists (select 1 from jsonb_object_keys(x) q where q not in ('t','url'))
                                                                                                                           or jsonb_typeof(x->'t') is distinct from 'string' or char_length(btrim(x->>'t')) not between 1 and 300
                                                                                                                                       or (x ? 'url' and (jsonb_typeof(x->'url') <> 'string' or x->>'url' !~ '^https?://[^\s]+$' or char_length(x->>'url') > 600)))
                                                                                                                                                   then raise exception 'sources: [{"t": "title (1–300)", "url": "https://…"}], 1–30 items'; end if;
                                                                                                                                                             patch := patch || jsonb_build_object('sources', v);
        else raise exception 'unknown field "%"', k;
        end if;
      end loop;

      select * into s from public.species where lower(btrim(latin)) = lower(lat);
      if not found then
        insert into public.species (latin, name_pl, name_en, name_ru, note, info)
        values (lat, coalesce(cols->>'name_pl',''), coalesce(cols->>'name_en',''), coalesce(cols->>'name_ru',''), coalesce(cols->>'note',''),
                case when patch ? 'group' then patch else patch || '{"group":"bird"}' end);
        rep := app._ai_rep(rep, 'added', to_jsonb(lat));
      else
        lk := coalesce(s.info->'locked', '[]'); setc := '{}'; seti := '{}'; kept := '{}'; lkd := '{}';
        for c, v in select * from jsonb_each(cols) loop
          if to_jsonb(s)->c = v then continue; end if;
          if lk ? '*' or lk ? c then lkd := lkd || c;
          elsif rp or btrim(coalesce(to_jsonb(s)->>c, '')) = '' then setc := setc || jsonb_build_object(c, v);
          else kept := kept || c; end if;
        end loop;
        for k, v in select * from jsonb_each(patch) loop
          if s.info->k = v then continue; end if;
          if lk ? '*' or lk ? k then lkd := lkd || k;
          elsif rp or app._ai_empty(s.info->k) then seti := seti || jsonb_build_object(k, v);
          else kept := kept || k; end if;
        end loop;
        if setc = '{}'::jsonb and seti = '{}'::jsonb then
          rep := app._ai_rep(rep, 'same', jsonb_strip_nulls(jsonb_build_object('latin', lat,
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        else
          update public.species set
            name_pl = coalesce(setc->>'name_pl', name_pl), name_en = coalesce(setc->>'name_en', name_en),
            name_ru = coalesce(setc->>'name_ru', name_ru), note = coalesce(setc->>'note', note),
            info = coalesce(info, '{}') || seti
          where id = s.id;
          rep := app._ai_rep(rep, 'updated', jsonb_strip_nulls(jsonb_build_object('latin', lat,
                 'set', (select jsonb_agg(x) from (select jsonb_object_keys(setc) x union all select jsonb_object_keys(seti)) q),
                 'kept', case when kept <> '{}' then to_jsonb(kept) end, 'locked', case when lkd <> '{}' then to_jsonb(lkd) end)));
        end if;
      end if;
    exception when others then
      rep := app._ai_rep(rep, 'errors', jsonb_build_object('n', n, 'item', nullif(lat, ''), 'error', sqlerrm));
    end;
  end loop;
  return rep;
end $function$
;
CREATE OR REPLACE FUNCTION app._ai_tr(v jsonb, k text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare r jsonb := '{}'; l text; x jsonb;
begin
  if jsonb_typeof(v) = 'string' then v := jsonb_build_object('pl', v); end if;
  if jsonb_typeof(v) <> 'object' then raise exception '%: text or {"pl","en","ru"}', k; end if;
  for l, x in select * from jsonb_each(v) loop
    if l not in ('pl','en','ru') then raise exception '%: unknown language "%" (pl, en, ru)', k, l; end if;
    if jsonb_typeof(x) <> 'string' then raise exception '%.%: must be text', k, l; end if;
    if btrim(x #>> '{}') <> '' then r := r || jsonb_build_object(l, btrim(x #>> '{}')); end if;
  end loop;
  if r = '{}'::jsonb then raise exception '%: empty text', k; end if;
  return r || jsonb_build_object('src', case when r ? 'pl' then 'pl' when r ? 'en' then 'en' else 'ru' end);
end $function$
;
CREATE OR REPLACE FUNCTION app.active_departments()
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when app.in_test() then array(select 'test'::text from public.profiles p where p.id = (select auth.uid()) and p.active)
  else array(select distinct d from public.profiles p cross join lateral unnest(p.departments) d
    left join public.department_preferences pref on pref.user_id=p.id
    where p.id=(select auth.uid()) and p.active and (cardinality(p.departments)=1 or not(d=any(coalesce(pref.muted,'{}'))))) end
$function$
;
CREATE OR REPLACE FUNCTION app.ai_collection(items jsonb, dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb; d text;
begin
  begin r := app._ai_finish(app._ai_collection(items), dry);
  exception when sqlstate 'ZZ001' then get stacked diagnostics d = pg_exception_detail; return d::jsonb || '{"saved":false}'; end;
  return r || '{"saved":true}';
end $function$
;
CREATE OR REPLACE FUNCTION app.ai_dev(pl text, ru text, en text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  insert into public.change_log (kind, entity, action, summary, extra)
  values ('dev', 'app', 'note', pl, jsonb_build_object('pl', pl, 'ru', ru, 'en', en))
  returning 'v' || ver
$function$
;
CREATE OR REPLACE FUNCTION app.ai_dev(summary text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  insert into public.change_log (kind, entity, action, summary) values ('dev', 'app', 'note', summary) returning 'v' || ver
$function$
;
CREATE OR REPLACE FUNCTION app.ai_enclosures(items jsonb, dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb; d text;
begin
  begin r := app._ai_finish(app._ai_enclosures(items), dry);
  exception when sqlstate 'ZZ001' then get stacked diagnostics d = pg_exception_detail; return d::jsonb || '{"saved":false}'; end;
  return r || '{"saved":true}';
end $function$
;
CREATE OR REPLACE FUNCTION app.ai_ls(what text DEFAULT 'species'::text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case lower(what)
    when 'species' then (select string_agg(concat_ws(' | ', latin, nullif(name_pl,''), nullif(name_en,''), nullif(name_ru,''), info->>'group'), E'\n' order by latin) from public.species)
    when 'enclosures' then (select string_agg(concat_ws(' | ', e.name, e.kind, 'in ' || p.name, case when not e.active then 'inactive' end), E'\n' order by coalesce(p.name, e.name), e.name)
                            from public.enclosures e left join public.enclosures p on p.id = e.parent_id where e.department <> 'test')
    when 'collection' then (select string_agg(concat_ws(' | ', c.name, s.latin, nullif(c.encl,''), case when c.grp is not null then 'group' end, nullif(c.status,'active')), E'\n' order by c.name)
                            from public.collection c left join public.species s on s.id = c.species_id where c.department <> 'test')
    when 'gaps' then (select string_agg(q.latin || ' — ' || q.miss, E'\n' order by q.latin) from (select s.latin, array_to_string(array(
                        select k from unnest(array['name_pl','name_en','name_ru','photo','iucn','order','family','size','range','habitat','diet_wild','behaviour','breeding','diet_zoo','husbandry','health','sex',
                                                   case coalesce(s.info->>'group','bird') when 'bird' then 'incub_days' when 'mammal' then 'gest_days' end,
                                                   case when coalesce(s.info->>'group','bird') = 'bird' then 'fledge_days' end]) k
                        where k is not null and case k when 'name_pl' then s.name_pl = '' when 'name_en' then s.name_en = '' when 'name_ru' then s.name_ru = ''
                                                       else app._ai_empty(s.info->k) end), ' ') miss
                      from public.species s) q where q.miss <> '')
    else 'what: species | enclosures | collection | gaps' end
$function$
;
CREATE OR REPLACE FUNCTION app.ai_species(items jsonb, dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb; d text;
begin
  begin r := app._ai_finish(app._ai_species(items), dry);
  exception when sqlstate 'ZZ001' then get stacked diagnostics d = pg_exception_detail; return d::jsonb || '{"saved":false}'; end;
  return r || '{"saved":true}';
end $function$
;
CREATE OR REPLACE FUNCTION app.assign_department()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare is_test boolean := coalesce(new.department='test', app.in_test()); linked text; n text; ids text[]; dep text; existing jsonb := case when tg_op='UPDATE' then to_jsonb(old) else '{}' end;
begin
 if tg_op='UPDATE' and new.department is distinct from old.department then raise insufficient_privilege; end if;
 if tg_table_name='enclosures' then
   if new.parent_id is not null and (existing->>'parent_id') is distinct from new.parent_id::text then
     select department into strict linked from public.enclosures where id=new.parent_id;
   end if;
 elsif tg_table_name='collection' then
   if coalesce(new.encl,'')<>'' and (existing->>'encl') is distinct from new.encl then
     select department into strict linked from public.enclosures where (department='test')=is_test and lower(btrim(name))=lower(btrim(new.encl));
   end if;
   if new.parents is distinct from existing->'parents' then
     for n in select jsonb_array_elements_text(new.parents) loop
       select department into strict dep from public.collection where id=n::uuid;
       if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
     end loop;
   end if;
 elsif tg_table_name='records' then
   if nullif(new.f->>'place','') is not null then
     if new.f->>'place' is distinct from existing->'f'->>'place' or new.bird is distinct from existing->>'bird' then
       select department into strict linked from public.enclosures where (department='test')=is_test and lower(btrim(name))=lower(btrim(new.f->>'place'));
       if lower(btrim(new.bird))<>lower(btrim(new.f->>'place')) then raise check_violation; end if;
     end if;
   elsif coalesce(new.bird,'') not in ('','—') and (new.bird is distinct from existing->>'bird' or existing->'f' ? 'place') then
     select department into strict linked from public.collection where (department='test')=is_test and lower(btrim(name))=lower(btrim(new.bird));
   end if;
   foreach n in array array['rx','of','feedPlan'] loop
     if nullif(new.f->>n,'') is not null and new.f->>n is distinct from existing->'f'->>n then
       select department into strict dep from public.records where id=(new.f->>n)::uuid;
       if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
     end if;
   end loop;
   if new.type='expo' or coalesce(new.f->>'k',new.type)='arrive' then
     ids:=case when new.type='expo' then array['from','to'] else array['to'] end;
     foreach n in array ids loop
       if nullif(new.f->>n,'') is not null and new.f->>n is distinct from existing->'f'->>n then
         select department into strict dep from public.enclosures where (department='test')=is_test and lower(btrim(name))=lower(btrim(new.f->>n));
         if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
       end if;
     end loop;
   end if;
   foreach n in array array['par','kids'] loop
     if jsonb_typeof(new.f->n)='array' and new.f->n is distinct from existing->'f'->n then
       for dep in select jsonb_array_elements_text(new.f->n) loop
         select department into strict dep from public.collection where (department='test')=is_test and lower(btrim(name))=lower(btrim(dep));
         if linked is not null and dep<>linked then raise check_violation; end if; linked:=dep;
       end loop;
     end if;
   end loop;
 end if;
 if new.department is null then
   new.department:=linked;
   if new.department is null then
     if auth.uid() is null then new.department:='ptaszarnia';
     else ids:=app.active_departments(); if cardinality(ids)=1 then new.department:=ids[1]; end if;
     end if;
   end if;
 end if;
 if new.department is null or (linked is not null and new.department<>linked) then raise check_violation using message='Choose a matching department'; end if;
 return new;
exception when no_data_found then raise check_violation using message='Linked card unavailable';
end $function$
;
CREATE OR REPLACE FUNCTION app.can_read()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select app.my_role() is not null
$function$
;
CREATE OR REPLACE FUNCTION app.can_write()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(app.my_role() in ('admin', 'staff'), false)
$function$
;
CREATE OR REPLACE FUNCTION app.card_tag_gone()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.collection set tags = array_remove(tags, old.id) where old.id = any(tags);
  return old;
end $function$
;
CREATE OR REPLACE FUNCTION app.change_log_ver()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.kind = 'dev' and new.ver is null then
    select coalesce(max(ver), 0) + 1 into new.ver from public.change_log where kind = 'dev';
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.check_reply_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.parent_id is not null and not exists(select 1 from public.comments c where c.id=new.parent_id and c.record_id=new.record_id) then raise check_violation; end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.collection_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if lower(btrim(new.name))<>lower(btrim(old.name)) or new.species_id is distinct from old.species_id then
   update public.records r set bird=new.name, species_id=coalesce(new.species_id,r.species_id)
    where r.department=old.department and not (r.f ? 'place') and lower(btrim(r.bird))=lower(btrim(old.name));
 end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.drop_owner_photos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.photos p where p.owner_id = old.id
    and p.owner_type = case tg_table_name when 'records' then 'record' when 'collection' then 'bird' when 'enclosures' then 'encl' when 'drugs' then 'drug' when 'study_foods' then 'study_food' when 'study_entries' then 'study_entry' else 'species' end;
  return old;
end $function$
;
CREATE OR REPLACE FUNCTION app.enclosure_no_cycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cur uuid := new.parent_id; n int := 0;
begin
  while cur is not null loop
    if cur = new.id then raise exception 'enclosure cycle' using errcode = '23514'; end if;
    n := n + 1; if n > 50 then raise exception 'enclosure nesting too deep' using errcode = '23514'; end if;
    select e.parent_id into cur from public.enclosures e where e.id = cur;
  end loop;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.enclosure_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if btrim(new.name)<>btrim(old.name) then
   update public.collection set encl=btrim(new.name)
    where department=old.department and lower(btrim(encl))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('to',btrim(new.name))
    where department=old.department and (type='expo' or f->>'k'='arrive') and lower(btrim(f->>'to'))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('from',btrim(new.name))
    where department=old.department and type='expo' and lower(btrim(f->>'from'))=lower(btrim(old.name));
   update public.records set f=f||jsonb_build_object('place',btrim(new.name)), bird=btrim(new.name)
    where department=old.department and lower(btrim(f->>'place'))=lower(btrim(old.name));
 end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.feedback_comment_edited()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.body is distinct from old.body then new.edited_at := now(); else new.edited_at := old.edited_at; end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.in_test()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select p.test_mode from public.profiles p where p.id = (select auth.uid())), false)
$function$
;
CREATE OR REPLACE FUNCTION app.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(app.my_role() = 'admin', false)
$function$
;
CREATE OR REPLACE FUNCTION app.log_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb := to_jsonb(coalesce(new, old)); o jsonb; ch text[]; lbl text;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if r ->> 'department' = 'test' then return null; end if; -- in_test_department
  if tg_op = 'UPDATE' then
    o := to_jsonb(old);
    select array_agg(e.k order by e.k) into ch from jsonb_each(r) as e(k, v)
     where e.k not in ('updated_at', 'created_at', 'created_by', 'test_mode') and o -> e.k is distinct from e.v;
    if ch is null then return null; end if;
  end if;
  lbl := case tg_table_name
    when 'species' then coalesce(nullif(r ->> 'name_ru', ''), nullif(r ->> 'name_pl', ''), r ->> 'latin')
    when 'records' then r ->> 'bird'
    when 'photos' then r ->> 'owner_type'
    when 'profiles' then coalesce(nullif(r ->> 'display_name', ''), r ->> 'login')
    else r ->> 'name' end;
  insert into public.change_log (department, actor, kind, entity, entity_id, action, label, fields, extra)
  values (coalesce(r->>'department', (app.active_departments())[1], 'ptaszarnia'), auth.uid(), case when auth.uid() is null then 'ai' else 'user' end, tg_table_name, (r ->> 'id')::uuid, lower(tg_op), coalesce(lbl, ''), coalesce(ch, '{}'),
          case when tg_table_name = 'records' then jsonb_build_object('type', r ->> 'type')
               when tg_table_name = 'photos' then jsonb_build_object('owner', r ->> 'owner_id') end);
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION app.my_notes_touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin new.updated_at := now(); new.created_by := old.created_by; return new; end $function$
;
CREATE OR REPLACE FUNCTION app.my_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.active
$function$
;
CREATE OR REPLACE FUNCTION app.notify_queue()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;
CREATE OR REPLACE FUNCTION app.notify_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s text;
begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'notify_secret';
  if s is null then return; end if;
  perform net.http_post(url := 'https://nszeqgopzonpplfznaat.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s),
    body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 30000);
end $function$
;
CREATE OR REPLACE FUNCTION app.photo_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 case new.owner_type
 when 'bird' then select department into strict new.department from public.collection where id=new.owner_id;
 when 'encl' then select department into strict new.department from public.enclosures where id=new.owner_id;
 when 'record' then select department into strict new.department from public.records where id=new.owner_id;
 when 'drug' then select department into strict new.department from public.drugs where id=new.owner_id;
 when 'study_food' then select department into strict new.department from public.study_foods where id=new.owner_id;
 when 'study_entry' then select department into strict new.department from public.study_entries where id=new.owner_id;
 when 'species' then perform 1 from public.species where id=new.owner_id; if not found then raise check_violation; end if; new.department:=null;
 else raise check_violation; end case;
 return new;
exception when no_data_found then raise check_violation using message='Photo owner unavailable';
end $function$
;
CREATE OR REPLACE FUNCTION app.queue_feedback_alert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tid uuid; event text;
begin
 if tg_op='DELETE' then
   tid:=old.id; event:='deleted';
 elsif tg_table_name='feedback_comments' then
   tid:=new.task_id; event:='comment';
 elsif tg_op='UPDATE' then
   if new.status=old.status then return new; end if;
   tid:=new.id; event:=new.status;
 else
   tid:=new.id; event:='created';
 end if;
 insert into public.feedback_alerts(user_id,task_id,action,global_only)
 select w.user_id,tid,event,bool_and(w.task_id is null)
 from public.feedback_watches w join public.profiles p on p.id=w.user_id
 where p.active and w.user_id is distinct from auth.uid()
   and (w.task_id=tid or (w.task_id is null and p.role='admin'))
   and not exists (select from public.notify_pause n where n.user_id=w.user_id and n.until>now())
 group by w.user_id;
 if tg_op='DELETE' then return old; end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.report_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
                              declare s text;
                              begin
                                select decrypted_secret into s from vault.decrypted_secrets where name = 'notify_secret';
                                  if s is null then return; end if;
                                    perform net.http_post(url := 'https://nszeqgopzonpplfznaat.supabase.co/functions/v1/report',
                                        headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s),
                                            body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 60000);
                                            end $function$
;
CREATE OR REPLACE FUNCTION app.row_locks()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare lk jsonb; k text; o jsonb := to_jsonb(old); n jsonb := to_jsonb(new);
begin
  if auth.uid() is not null and app.is_admin() then return new; end if;
  lk := coalesce(old.locked, '[]'::jsonb);
  if jsonb_typeof(lk) <> 'array' then lk := '[]'::jsonb; end if;
  n := jsonb_set(n, '{locked}', lk);
  if lk ? '*' then
    n := o;
  else
    for k in select jsonb_array_elements_text(lk) loop
      if o ? k and k not in ('id', 'created_at', 'created_by') then n := jsonb_set(n, array[k], o->k); end if;
    end loop;
  end if;
  new := jsonb_populate_record(new, n);
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.settings_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
          begin
            new.updated_at := now();
              new.updated_by := auth.uid();
                return new;
                end $function$
;
CREATE OR REPLACE FUNCTION app.species_locks()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare lk jsonb; k text;
begin
  if auth.uid() is not null and app.is_admin() then return new; end if;
  lk := coalesce(old.info->'locked', '[]'::jsonb);
  if jsonb_typeof(lk) <> 'array' then lk := '[]'::jsonb; end if;
  if lk ? '*' then
    new.info := old.info; new.note := old.note; new.latin := old.latin;
    new.name_ru := old.name_ru; new.name_pl := old.name_pl; new.name_en := old.name_en;
    return new;
  end if;
  new.info := coalesce(new.info, '{}'::jsonb);
  if jsonb_array_length(lk) > 0 then new.info := jsonb_set(new.info, '{locked}', lk);
  else new.info := new.info - 'locked'; end if;
  for k in select jsonb_array_elements_text(lk) loop
    case k
      when 'note' then new.note := old.note;
      when 'latin' then new.latin := old.latin;
      when 'name_ru' then new.name_ru := old.name_ru;
      when 'name_pl' then new.name_pl := old.name_pl;
      when 'name_en' then new.name_en := old.name_en;
      else
        if old.info ? k then new.info := jsonb_set(new.info, array[k], old.info->k); else new.info := new.info - k; end if;
        if k = 'photo' then
          if old.info ? 'main' then new.info := jsonb_set(new.info, '{main}', old.info->'main'); else new.info := new.info - 'main'; end if;
        end if;
    end case;
  end loop;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.study_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d text;
begin
  if tg_op = 'UPDATE' then
    if new.created_by is distinct from old.created_by and new.created_by is not null then new.created_by := old.created_by; end if;
    if tg_table_name = 'studies' then new.department := old.department; new.updated_at := now(); return new; end if;
    new.study_id := old.study_id; new.department := old.department; return new;
  end if;
  if tg_table_name = 'studies' then return new; end if;
  select department into d from public.studies where id = new.study_id;
  if d is null then raise insufficient_privilege; end if;
  new.department := d;
  if tg_table_name = 'study_animals' then
    if not exists (select 1 from public.collection c where c.id = new.animal_id and c.department = d) then raise check_violation; end if;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION app.valid_feedback_images(p text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select cardinality(p) <= 3 and coalesce(array_ndims(p),1)=1 and not exists (
   select 1 from unnest(p) as x where x is null or length(x) not between 24 and 960000
     or left(x,4) <> '/9j/' or x ~ '[^a-zA-Z0-9+/=]'
 )
$function$
;
CREATE OR REPLACE FUNCTION public.claim_first_admin(p_name text DEFAULT ''::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  em text;
begin
  if uid is null then return false; end if;
  lock table public.profiles in share row exclusive mode;
  if exists (select 1 from public.profiles where role = 'admin') then return false; end if;
  select u.email into em from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  if em is null then return false; end if;
  insert into public.profiles (id, login, display_name, role)
  values (uid, lower(em), left(coalesce(nullif(btrim(p_name), ''), split_part(em, '@', 1)), 80), 'admin')
  on conflict (id) do update set role = 'admin', active = true;
  return true;
end $function$
;
CREATE OR REPLACE FUNCTION public.is_department_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.department_members
    where user_id = (select auth.uid())
  )
$function$
;
CREATE OR REPLACE FUNCTION public.journal_has_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.profiles where role = 'admin')
$function$
;
CREATE OR REPLACE FUNCTION public.my_note_remind(p_id uuid, p_done boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid := auth.uid(); r public.my_notes;
begin
  if u is null or not app.can_read() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.my_notes where id = p_id for update;
  if not found or r.test <> app.in_test() or not (r.created_by = u or u = any(r.shared_with)) then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_done then
    update public.my_notes set f = f || jsonb_build_object('done', (extract(epoch from now()) * 1000)::bigint) where id = p_id returning * into r;
  else
    update public.my_notes set f = (f - 'done') || jsonb_build_object('rem', to_char((now() at time zone 'Europe/Warsaw')::date + 1, 'YYYY-MM-DD')) where id = p_id returning * into r;
  end if;
  return to_jsonb(r);
end $function$
;
CREATE OR REPLACE FUNCTION public.notify_keys()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets where name in ('notify_secret', 'vapid_public', 'vapid_private');
$function$
;
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.split_collection_group(p_id uuid, p_version timestamp with time zone, p_counts jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select public.split_collection_group_v2(p_id, p_version, p_counts, false) $function$
;
CREATE OR REPLACE FUNCTION public.split_collection_group_v2(p_id uuid, p_version timestamp with time zone, p_counts jsonb, p_convert boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  source public.collection%rowtype;
  individual public.collection%rowtype;
  remaining jsonb;
  cards jsonb := '[]';
  category text;
  requested integer;
  available integer;
  removed bigint := 0;
  left_in_group bigint := 0;
  next_status text;
  current_enclosure text;
  base_name text;
  label text;
  new_id uuid;
  history_ids uuid[];
  remainder_sex text;
  group_age_class text;
begin
  if auth.uid() is null or not app.can_write() then
    raise insufficient_privilege;
  end if;

  select * into source from public.collection where id = p_id for update;
  if not found or source.status <> 'active' or source.grp is null
      or source.updated_at is distinct from p_version then
    raise exception using errcode = '40001', message = 'Group has changed';
  end if;
  if source.grp->>'unk' = 'true' or jsonb_typeof(p_counts) is distinct from 'object'
      or (p_counts - array['m', 'f', 'u', 'j']) <> '{}'::jsonb then
    raise invalid_parameter_value;
  end if;

  group_age_class := source.age_class;
  remaining := source.grp;
  foreach category in array array['m', 'f', 'u', 'j'] loop
    if (p_counts ? category) and coalesce(p_counts->>category, '') !~ '^[0-9]+$' then
      raise invalid_parameter_value;
    end if;
    requested := coalesce((p_counts->>category)::integer, 0);
    available := coalesce((source.grp->>category)::integer, 0);
    if requested > available then
      raise invalid_parameter_value;
    end if;
    remaining := jsonb_set(remaining, array[category], to_jsonb(available - requested));
    removed := removed + requested;
    left_in_group := left_in_group + available - requested;
  end loop;
  if removed = 0 then
    raise invalid_parameter_value;
  end if;

  select coalesce(array_agg(distinct id), '{}'::uuid[]) into history_ids
  from public.records
  where department = source.department and coalesce(f->>'place', '') = ''
    and lower(btrim(bird)) = lower(btrim(source.name));
  history_ids := array(select distinct unnest(history_ids || coalesce(source.shared_history_ids, '{}'::uuid[])));
  if p_convert and left_in_group <> 1 then
    raise invalid_parameter_value;
  end if;
  select case when remaining->>'m' = '1' then 'm' when remaining->>'f' = '1' then 'f' else '' end into remainder_sex;
  next_status := case when left_in_group = 0 then 'out' else 'active' end;
  update public.collection set grp = case when p_convert then null else remaining end, status = next_status,
    sex = case when p_convert then remainder_sex else sex end,
    age_class = case when p_convert and remaining->>'j' = '1' then 'young' else age_class end where id = p_id returning * into source;
  -- Existing locks may restore the old values, and RLS may prevent the update.
  if not found or source.grp is distinct from (case when p_convert then null else remaining end) or source.status is distinct from next_status
      or (p_convert and source.sex is distinct from remainder_sex)
      or (p_convert and remaining->>'j' = '1' and source.age_class is distinct from 'young') then
    raise insufficient_privilege;
  end if;

  select r.f->>'to' into current_enclosure
    from public.records r
    where (r.type = 'expo' or (r.type = 'obs' and r.f->>'k' = 'expo'))
      and lower(btrim(r.bird)) = lower(btrim(source.name))
      and coalesce(r.f->>'to', '') <> ''
      and r.event_at >= coalesce(source.encl_at, '1970-01-01'::timestamptz)
    order by r.event_at desc, r.id desc limit 1;

  select coalesce(nullif(s.name_pl, ''), nullif(s.name_ru, ''), nullif(s.name_en, ''), nullif(s.latin, ''))
    into base_name from public.species s where s.id = source.species_id;
  base_name := coalesce(base_name, source.name);

  foreach category in array array['m', 'f', 'u', 'j'] loop
    label := case category when 'm' then 'samiec' when 'f' then 'samica'
      when 'j' then 'młode' else 'płeć nieznana' end;
    for n in 1..coalesce((p_counts->>category)::integer, 0) loop
      new_id := gen_random_uuid();
      insert into public.collection (
        department, shared_history_ids, id, name, species_id, sex, encl, encl_at, born, arrived, origin, parents, age_class, age_n, age_at, created_by
      ) values (
        source.department, history_ids, new_id, left(base_name, 90) || ' - ' || label || ' ' || left(new_id::text, 8),
        source.species_id, case when category in ('m', 'f') then category else '' end,
        coalesce(current_enclosure, source.encl), now(), source.born, source.arrived, source.origin, source.parents,
        case when category = 'j' then coalesce(group_age_class, 'young') else group_age_class end,
        source.age_n, source.age_at, auth.uid()
      ) returning * into individual;
      cards := cards || to_jsonb(individual);
    end loop;
  end loop;

  return jsonb_build_object('group', to_jsonb(source), 'individuals', cards);
end;
$function$
;

-- ===== Tables =====

create table app.collection_ids_backup (
  id uuid,
  name text,
  ring text,
  chip text,
  origin text,
  note text,
  arrived date,
  saved_at timestamp with time zone
);
create table public.account_passwords (
  user_id uuid not null,
  password text not null,
  updated_at timestamp with time zone default now() not null
);
create table public.app_settings (
  key text not null,
  value jsonb not null,
  updated_by uuid,
  updated_at timestamp with time zone default now() not null
);
create table public.bird_events (
  id uuid default gen_random_uuid() not null,
  bird_id uuid not null,
  type text not null,
  event_at timestamp with time zone not null,
  note text default ''::text not null,
  details text default ''::text not null,
  quantity integer,
  photo_path text,
  author_id uuid default auth.uid() not null,
  created_at timestamp with time zone default now() not null
);
create table public.birds (
  id uuid default gen_random_uuid() not null,
  tag text not null,
  name text not null,
  place text default ''::text not null,
  note text default ''::text not null,
  photo_path text,
  author_id uuid default auth.uid() not null,
  created_at timestamp with time zone default now() not null
);
create table public.card_tags (
  id uuid default gen_random_uuid() not null,
  department text default 'ptaszarnia'::text not null,
  name text not null,
  color smallint default 0 not null,
  sort integer default 0 not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null
);
create table public.change_log (
  id bigint generated always as identity not null,
  at timestamp with time zone default now() not null,
  actor uuid,
  kind text default 'user'::text not null,
  entity text default ''::text not null,
  entity_id uuid,
  action text default ''::text not null,
  label text default ''::text not null,
  fields text[] default '{}'::text[] not null,
  extra jsonb,
  summary text default ''::text not null,
  ver integer,
  department text default 'ptaszarnia'::text not null
);
create table public.collection (
  id uuid default gen_random_uuid() not null,
  name text not null,
  species_id uuid,
  sex text default ''::text not null,
  ring text default ''::text not null,
  chip text default ''::text not null,
  born date,
  arrived date,
  origin text default ''::text not null,
  encl text default ''::text not null,
  encl_at timestamp with time zone,
  status text default 'active'::text not null,
  note text default ''::text not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  names jsonb default '[]'::jsonb not null,
  locked jsonb default '[]'::jsonb not null,
  grp jsonb,
  parents jsonb default '[]'::jsonb not null,
  age_class text,
  age_n integer,
  age_at date,
  department text not null,
  shared_history_ids uuid[] default '{}'::uuid[] not null,
  tags uuid[] default '{}'::uuid[] not null,
  zims text default ''::text not null,
  kw text default ''::text not null,
  state text default ''::text not null,
  state_at timestamp with time zone,
  state_rec uuid
);
create table public.comments (
  id uuid default gen_random_uuid() not null,
  record_id uuid not null,
  parent_id uuid,
  body text not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null
);
create table public.department_members (
  user_id uuid not null
);
create table public.department_preferences (
  user_id uuid not null,
  muted text[] default '{}'::text[] not null
);
create table public.drugs (
  id uuid default gen_random_uuid() not null,
  name text not null,
  substance text default ''::text not null,
  form smallint,
  conc text default ''::text not null,
  routes jsonb default '[]'::jsonb not null,
  maker text default ''::text not null,
  dose text default ''::text not null,
  use text default ''::text not null,
  contra text default ''::text not null,
  storage text default ''::text not null,
  note text default ''::text not null,
  locked jsonb default '[]'::jsonb not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  department text not null
);
create table public.enclosures (
  id uuid default gen_random_uuid() not null,
  name text not null,
  kind text default 'enclosure'::text not null,
  area text default ''::text not null,
  size text default ''::text not null,
  capacity integer,
  active boolean default true not null,
  note text default ''::text not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  parent_id uuid,
  names jsonb default '[]'::jsonb not null,
  locked jsonb default '[]'::jsonb not null,
  department text not null
);
create table public.feedback_alerts (
  id bigint generated always as identity not null,
  user_id uuid not null,
  task_id uuid not null,
  action text not null,
  global_only boolean not null,
  created_at timestamp with time zone default now() not null
);
create table public.feedback_comments (
  id uuid default gen_random_uuid() not null,
  task_id uuid not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  body text not null,
  pictures text[] default '{}'::text[] not null,
  picture_count integer generated always as (cardinality(pictures)) stored,
  edited_at timestamp with time zone
);
create table public.feedback_tasks (
  id uuid default gen_random_uuid() not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  kind text not null,
  status text default 'new'::text not null,
  body text not null,
  pictures text[] default '{}'::text[] not null,
  picture_count integer generated always as (cardinality(pictures)) stored,
  archived boolean default false not null
);
create table public.feedback_watches (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  task_id uuid
);
create table public.my_notes (
  id uuid default gen_random_uuid() not null,
  created_by uuid default auth.uid() not null,
  department text,
  type text default 'obs'::text not null,
  species_id uuid,
  bird text default '—'::text not null,
  event_at timestamp with time zone default now() not null,
  f jsonb default '{}'::jsonb not null,
  note text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  shared_with uuid[] default '{}'::uuid[] not null,
  test boolean default app.in_test() not null
);
create table public.notify_events (
  id bigint generated always as identity not null,
  kind text not null,
  tbl text not null,
  row_id uuid not null,
  actor uuid,
  created_at timestamp with time zone default now() not null
);
create table public.notify_pause (
  user_id uuid default auth.uid() not null,
  until timestamp with time zone not null,
  created_at timestamp with time zone default now() not null
);
create table public.notify_sent (
  key text not null,
  sent_at timestamp with time zone default now() not null
);
create table public.notify_subs (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kind text not null,
  target uuid,
  opts jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  created_by uuid default auth.uid(),
  test boolean default app.in_test() not null
);
create table public.photos (
  id uuid default gen_random_uuid() not null,
  owner_type text not null,
  owner_id uuid not null,
  path text not null,
  width integer,
  height integer,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  pos jsonb,
  department text
);
create table public.profiles (
  id uuid not null,
  login text not null,
  display_name text default ''::text not null,
  role text default 'staff'::text not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  departments text[] default '{}'::text[] not null,
  show_in_lists boolean default true not null,
  first_name text,
  last_name text,
  unit text,
  test_mode boolean default false not null
);
create table public.push_devices (
  id uuid not null,
  user_id uuid not null,
  label text default ''::text not null,
  endpoint text,
  keys jsonb,
  lang text default 'pl'::text not null,
  enabled boolean default true not null,
  last_seen timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null
);
create table public.records (
  id uuid default gen_random_uuid() not null,
  type text not null,
  species_id uuid,
  bird text not null,
  event_at timestamp with time zone not null,
  f jsonb default '{}'::jsonb not null,
  note text default ''::text not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  department text not null
);
create table public.report_subs (
  id uuid default gen_random_uuid() not null,
  email text not null,
  departments text[] not null,
  kinds text[] not null,
  freq text default 'day'::text not null,
  weekday smallint,
  month_day smallint,
  hour smallint default 7 not null,
  lang text default 'pl'::text not null,
  active boolean default true not null,
  last_sent timestamp with time zone,
  last_count integer,
  last_error text,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  include_inventory boolean default false not null,
  include_dev boolean default false not null
);
create table public.species (
  id uuid default gen_random_uuid() not null,
  name_ru text default ''::text not null,
  name_pl text default ''::text not null,
  name_en text default ''::text not null,
  latin text default ''::text not null,
  note text default ''::text not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  info jsonb default '{}'::jsonb not null
);
create table public.studies (
  id uuid default gen_random_uuid() not null,
  department text not null,
  kind text default 'feeding'::text not null,
  name text not null,
  note text default ''::text not null,
  unit text default 'ml'::text not null,
  status text default 'active'::text not null,
  ended date,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table public.study_animals (
  id uuid default gen_random_uuid() not null,
  study_id uuid not null,
  department text not null,
  animal_id uuid,
  animal_name text default ''::text not null,
  day1 date not null,
  day1_no integer default 1 not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null
);
create table public.study_entries (
  id uuid default gen_random_uuid() not null,
  study_id uuid not null,
  department text not null,
  participant_id uuid not null,
  food_id uuid,
  at timestamp with time zone not null,
  given numeric,
  weight_g numeric,
  slot text,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  weight_conf smallint,
  note text
);
create table public.study_foods (
  id uuid default gen_random_uuid() not null,
  study_id uuid not null,
  department text not null,
  name text not null,
  dry_g numeric,
  water_ml numeric,
  note text default ''::text not null,
  sort integer default 0 not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null
);
create table public.study_plans (
  id uuid default gen_random_uuid() not null,
  study_id uuid not null,
  department text not null,
  participant_id uuid,
  day_from date not null,
  day_to date,
  times text[] not null,
  food_id uuid,
  amount numeric,
  remind uuid[] default '{}'::uuid[] not null,
  lead integer default 0 not null,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone default now() not null,
  amounts numeric[]
);

-- ===== Primary keys =====

alter table public.account_passwords add constraint account_passwords_pkey PRIMARY KEY (user_id);
alter table public.app_settings add constraint app_settings_pkey PRIMARY KEY (key);
alter table public.bird_events add constraint bird_events_pkey PRIMARY KEY (id);
alter table public.birds add constraint birds_pkey PRIMARY KEY (id);
alter table public.card_tags add constraint card_tags_pkey PRIMARY KEY (id);
alter table public.change_log add constraint change_log_pkey PRIMARY KEY (id);
alter table public.collection add constraint collection_pkey PRIMARY KEY (id);
alter table public.comments add constraint comments_pkey PRIMARY KEY (id);
alter table public.department_members add constraint department_members_pkey PRIMARY KEY (user_id);
alter table public.department_preferences add constraint department_preferences_pkey PRIMARY KEY (user_id);
alter table public.drugs add constraint drugs_pkey PRIMARY KEY (id);
alter table public.enclosures add constraint enclosures_pkey PRIMARY KEY (id);
alter table public.feedback_alerts add constraint feedback_alerts_pkey PRIMARY KEY (id);
alter table public.feedback_comments add constraint feedback_comments_pkey PRIMARY KEY (id);
alter table public.feedback_tasks add constraint feedback_tasks_pkey PRIMARY KEY (id);
alter table public.feedback_watches add constraint feedback_watches_pkey PRIMARY KEY (id);
alter table public.my_notes add constraint my_notes_pkey PRIMARY KEY (id);
alter table public.notify_events add constraint notify_events_pkey PRIMARY KEY (id);
alter table public.notify_pause add constraint notify_pause_pkey PRIMARY KEY (user_id);
alter table public.notify_sent add constraint notify_sent_pkey PRIMARY KEY (key);
alter table public.notify_subs add constraint notify_subs_pkey PRIMARY KEY (id);
alter table public.photos add constraint photos_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.push_devices add constraint push_devices_pkey PRIMARY KEY (id);
alter table public.records add constraint records_pkey PRIMARY KEY (id);
alter table public.report_subs add constraint report_subs_pkey PRIMARY KEY (id);
alter table public.species add constraint species_pkey PRIMARY KEY (id);
alter table public.studies add constraint studies_pkey PRIMARY KEY (id);
alter table public.study_animals add constraint study_animals_pkey PRIMARY KEY (id);
alter table public.study_entries add constraint study_entries_pkey PRIMARY KEY (id);
alter table public.study_foods add constraint study_foods_pkey PRIMARY KEY (id);
alter table public.study_plans add constraint study_plans_pkey PRIMARY KEY (id);

-- ===== Unique =====

alter table public.birds add constraint birds_tag_key UNIQUE (tag);
alter table public.feedback_watches add constraint feedback_watches_user_id_task_id_key UNIQUE NULLS NOT DISTINCT (user_id, task_id);
alter table public.photos add constraint photos_path_key UNIQUE (path);
alter table public.profiles add constraint profiles_login_key UNIQUE (login);
alter table public.study_animals add constraint study_animals_study_id_animal_id_key UNIQUE (study_id, animal_id);
alter table public.study_animals add constraint study_animals_study_id_id_key UNIQUE (study_id, id);
alter table public.study_foods add constraint study_foods_study_id_id_key UNIQUE (study_id, id);

-- ===== Checks =====

alter table public.account_passwords add constraint account_passwords_password_check CHECK (((char_length(password) >= 8) AND (char_length(password) <= 200)));
alter table public.app_settings add constraint app_settings_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{0,40}$'::text));
alter table public.app_settings add constraint app_settings_value_check CHECK ((pg_column_size(value) <= 4000));
alter table public.bird_events add constraint bird_events_check CHECK (((type = ANY (ARRAY['egg'::text, 'hatch'::text, 'fledge'::text])) = (quantity IS NOT NULL)));
alter table public.bird_events add constraint bird_events_check1 CHECK (((type <> ALL (ARRAY['transfer'::text, 'prescribe'::text, 'medication'::text])) OR (char_length(btrim(details)) > 0)));
alter table public.bird_events add constraint bird_events_details_check CHECK ((char_length(details) <= 240));
alter table public.bird_events add constraint bird_events_note_check CHECK ((char_length(note) <= 2000));
alter table public.bird_events add constraint bird_events_quantity_check CHECK (((quantity >= 1) AND (quantity <= 100)));
alter table public.bird_events add constraint bird_events_type_check CHECK ((type = ANY (ARRAY['transfer'::text, 'observation'::text, 'prescribe'::text, 'medication'::text, 'finish'::text, 'egg'::text, 'incubate'::text, 'hatch'::text, 'fledge'::text])));
alter table public.birds add constraint birds_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 100)));
alter table public.birds add constraint birds_note_check CHECK ((char_length(note) <= 2000));
alter table public.birds add constraint birds_place_check CHECK ((char_length(place) <= 120));
alter table public.birds add constraint birds_tag_check CHECK (((char_length(btrim(tag)) >= 1) AND (char_length(btrim(tag)) <= 40)));
alter table public.card_tags add constraint card_tags_color_check CHECK (((color >= 0) AND (color <= 7)));
alter table public.card_tags add constraint card_tags_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 40)));
alter table public.change_log add constraint change_log_action_check CHECK ((action = ANY (ARRAY['insert'::text, 'update'::text, 'delete'::text, 'note'::text])));
alter table public.change_log add constraint change_log_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text])));
alter table public.change_log add constraint change_log_kind_check CHECK ((kind = ANY (ARRAY['user'::text, 'ai'::text, 'dev'::text])));
alter table public.change_log add constraint change_log_summary_check CHECK ((char_length(summary) <= 1000));
alter table public.collection add constraint collection_age_class_check CHECK ((age_class = ANY (ARRAY['chick'::text, 'young'::text, 'adult'::text, 'old'::text, 'num'::text])));
alter table public.collection add constraint collection_age_n_check CHECK (((age_n >= 0) AND (age_n <= 2400)));
alter table public.collection add constraint collection_chip_check CHECK ((char_length(chip) <= 80));
alter table public.collection add constraint collection_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.collection add constraint collection_encl_check CHECK ((char_length(encl) <= 120));
alter table public.collection add constraint collection_grp_check CHECK (((grp IS NULL) OR ((jsonb_typeof(grp) = 'object'::text) AND (pg_column_size(grp) <= 500))));
alter table public.collection add constraint collection_ids_len CHECK (((length(zims) <= 60) AND (length(kw) <= 60) AND (length(state) <= 500)));
alter table public.collection add constraint collection_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120)));
alter table public.collection add constraint collection_names_array CHECK (((jsonb_typeof(names) = 'array'::text) AND (pg_column_size(names) <= 4000)));
alter table public.collection add constraint collection_note_check CHECK ((char_length(note) <= 4000));
alter table public.collection add constraint collection_origin_check CHECK ((char_length(origin) <= 200));
alter table public.collection add constraint collection_parents_check CHECK (((jsonb_typeof(parents) = 'array'::text) AND (pg_column_size(parents) <= 8000)));
alter table public.collection add constraint collection_ring_check CHECK ((char_length(ring) <= 80));
alter table public.collection add constraint collection_sex_check CHECK ((sex = ANY (ARRAY[''::text, 'f'::text, 'm'::text])));
alter table public.collection add constraint collection_status_check CHECK ((status = ANY (ARRAY['active'::text, 'out'::text])));
alter table public.comments add constraint comments_body_check CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 2000)));
alter table public.department_preferences add constraint department_preferences_muted_check CHECK (((muted <@ ARRAY['ptaszarnia'::text, 'cites'::text]) AND (array_position(muted, NULL::text) IS NULL)));
alter table public.drugs add constraint drugs_conc_check CHECK ((char_length(conc) <= 200));
alter table public.drugs add constraint drugs_contra_check CHECK ((char_length(contra) <= 4000));
alter table public.drugs add constraint drugs_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.drugs add constraint drugs_dose_check CHECK ((char_length(dose) <= 4000));
alter table public.drugs add constraint drugs_form_check CHECK (((form >= 0) AND (form <= 7)));
alter table public.drugs add constraint drugs_locked_check CHECK ((jsonb_typeof(locked) = 'array'::text));
alter table public.drugs add constraint drugs_maker_check CHECK ((char_length(maker) <= 200));
alter table public.drugs add constraint drugs_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 200)));
alter table public.drugs add constraint drugs_note_check CHECK ((char_length(note) <= 4000));
alter table public.drugs add constraint drugs_routes_check CHECK (((jsonb_typeof(routes) = 'array'::text) AND (pg_column_size(routes) <= 400)));
alter table public.drugs add constraint drugs_storage_check CHECK ((char_length(storage) <= 2000));
alter table public.drugs add constraint drugs_substance_check CHECK ((char_length(substance) <= 300));
alter table public.drugs add constraint drugs_use_check CHECK ((char_length(use) <= 4000));
alter table public.enclosures add constraint enclosures_area_check CHECK ((char_length(area) <= 120));
alter table public.enclosures add constraint enclosures_capacity_check CHECK (((capacity >= 1) AND (capacity <= 10000)));
alter table public.enclosures add constraint enclosures_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.enclosures add constraint enclosures_kind_check CHECK ((kind = ANY (ARRAY['building'::text, 'aviary'::text, 'enclosure'::text, 'cage'::text, 'incubator'::text, 'brooder'::text, 'room'::text, 'quarantine'::text, 'pond'::text, 'other'::text])));
alter table public.enclosures add constraint enclosures_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120)));
alter table public.enclosures add constraint enclosures_names_array CHECK (((jsonb_typeof(names) = 'array'::text) AND (pg_column_size(names) <= 4000)));
alter table public.enclosures add constraint enclosures_not_own_parent CHECK ((parent_id IS DISTINCT FROM id));
alter table public.enclosures add constraint enclosures_note_check CHECK ((char_length(note) <= 4000));
alter table public.enclosures add constraint enclosures_size_check CHECK ((char_length(size) <= 120));
alter table public.feedback_comments add constraint feedback_comments_body_check CHECK (((length(body) >= 1) AND (length(body) <= 2000) AND (body ~ '[^[:space:]]'::text)));
alter table public.feedback_comments add constraint feedback_comments_pictures_check CHECK (app.valid_feedback_images(pictures));
alter table public.feedback_tasks add constraint feedback_tasks_body_check CHECK (((length(body) >= 1) AND (length(body) <= 4000) AND (body ~ '[^[:space:]]'::text)));
alter table public.feedback_tasks add constraint feedback_tasks_kind_check CHECK ((kind = ANY (ARRAY['idea'::text, 'bug'::text, 'question'::text])));
alter table public.feedback_tasks add constraint feedback_tasks_pictures_check CHECK (app.valid_feedback_images(pictures));
alter table public.feedback_tasks add constraint feedback_tasks_status_check CHECK ((status = ANY (ARRAY['new'::text, 'working'::text, 'done'::text, 'rejected'::text])));
alter table public.my_notes add constraint my_notes_bird_check CHECK (((length(btrim(bird)) >= 1) AND (length(btrim(bird)) <= 200)));
alter table public.my_notes add constraint my_notes_f_check CHECK (((jsonb_typeof(f) = 'object'::text) AND (length((f)::text) <= 4000)));
alter table public.my_notes add constraint my_notes_note_check CHECK ((length(note) <= 4000));
alter table public.my_notes add constraint my_notes_shared_with_check CHECK ((cardinality(shared_with) <= 100));
alter table public.my_notes add constraint my_notes_type_check CHECK ((type = 'obs'::text));
alter table public.notify_subs add constraint notify_subs_check CHECK (((kind = 'once'::text) OR (target IS NOT NULL)));
alter table public.notify_subs add constraint notify_subs_kind_check CHECK ((kind = ANY (ARRAY['task'::text, 'an'::text, 'pl'::text, 'sp'::text, 'rec'::text, 'once'::text])));
alter table public.notify_subs add constraint notify_subs_opts_check CHECK ((pg_column_size(opts) <= 2000));
alter table public.photos add constraint photos_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.photos add constraint photos_owner_type_check CHECK ((owner_type = ANY (ARRAY['record'::text, 'bird'::text, 'species'::text, 'encl'::text, 'drug'::text, 'study_food'::text, 'study_entry'::text])));
alter table public.photos add constraint photos_path_check CHECK ((path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'::text));
alter table public.photos add constraint photos_pos_check CHECK (((pos IS NULL) OR ((jsonb_typeof(pos) = 'object'::text) AND (pg_column_size(pos) <= 200))));
alter table public.profiles add constraint profiles_departments_check CHECK (((departments <@ ARRAY['ptaszarnia'::text, 'cites'::text]) AND (array_position(departments, NULL::text) IS NULL)));
alter table public.profiles add constraint profiles_display_name_check CHECK ((char_length(display_name) <= 80));
alter table public.profiles add constraint profiles_login_check CHECK (((char_length(login) >= 2) AND (char_length(login) <= 120) AND (login = lower(login)) AND (login !~ '\s'::text)));
alter table public.profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'staff'::text, 'viewer'::text])));
alter table public.push_devices add constraint push_devices_endpoint_check CHECK (((endpoint IS NULL) OR ((endpoint ~ '^https://'::text) AND (length(endpoint) <= 1000))));
alter table public.push_devices add constraint push_devices_keys_check CHECK (((keys IS NULL) OR (pg_column_size(keys) <= 500)));
alter table public.push_devices add constraint push_devices_label_check CHECK ((length(label) <= 60));
alter table public.push_devices add constraint push_devices_lang_check CHECK ((lang = ANY (ARRAY['pl'::text, 'ru'::text, 'en'::text])));
alter table public.records add constraint records_bird_check CHECK (((char_length(btrim(bird)) <= 120) AND ((char_length(btrim(bird)) >= 1) OR (type = 'dept'::text))));
alter table public.records add constraint records_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.records add constraint records_f_check CHECK (((jsonb_typeof(f) = 'object'::text) AND (pg_column_size(f) <= 4000)));
alter table public.records add constraint records_note_check CHECK ((char_length(note) <= 4000));
alter table public.records add constraint records_type_check CHECK ((type = ANY (ARRAY['expo'::text, 'obs'::text, 'tstart'::text, 'tdose'::text, 'tend'::text, 'lay'::text, 'incub'::text, 'hatch'::text, 'fledge'::text, 'birth'::text, 'injury'::text, 'proc'::text, 'watch'::text, 'wend'::text, 'score'::text, 'mate'::text, 'diet'::text, 'env'::text, 'enr'::text, 'leave'::text, 'arrive'::text, 'dept'::text])));
alter table public.report_subs add constraint report_subs_check CHECK (((freq <> 'week'::text) OR (weekday IS NOT NULL)));
alter table public.report_subs add constraint report_subs_check1 CHECK (((freq <> 'month'::text) OR (month_day IS NOT NULL)));
alter table public.report_subs add constraint report_subs_departments_check CHECK (((cardinality(departments) > 0) AND (departments <@ ARRAY['ptaszarnia'::text, 'cites'::text])));
alter table public.report_subs add constraint report_subs_email_check CHECK (((email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'::text) AND (length(email) <= 254)));
alter table public.report_subs add constraint report_subs_freq_check CHECK ((freq = ANY (ARRAY['day'::text, 'week'::text, 'month'::text])));
alter table public.report_subs add constraint report_subs_hour_check CHECK (((hour >= 0) AND (hour <= 23)));
alter table public.report_subs add constraint report_subs_kinds_check CHECK ((((cardinality(kinds) > 0) OR include_dev OR include_inventory) AND (kinds <@ ARRAY['health'::text, 'move'::text, 'obs'::text, 'breed'::text, 'feed'::text, 'keep'::text, 'dept'::text])));
alter table public.report_subs add constraint report_subs_lang_check CHECK ((lang = ANY (ARRAY['pl'::text, 'ru'::text, 'en'::text])));
alter table public.report_subs add constraint report_subs_month_day_check CHECK (((month_day >= 1) AND (month_day <= 28)));
alter table public.report_subs add constraint report_subs_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)));
alter table public.species add constraint species_check CHECK ((char_length(btrim((((name_ru || name_pl) || name_en) || latin))) > 0));
alter table public.species add constraint species_info_object CHECK ((jsonb_typeof(info) = 'object'::text));
alter table public.species add constraint species_latin_check CHECK ((char_length(latin) <= 160));
alter table public.species add constraint species_name_en_check CHECK ((char_length(name_en) <= 160));
alter table public.species add constraint species_name_pl_check CHECK ((char_length(name_pl) <= 160));
alter table public.species add constraint species_name_ru_check CHECK ((char_length(name_ru) <= 160));
alter table public.species add constraint species_note_check CHECK ((char_length(note) <= 4000));
alter table public.studies add constraint studies_department_check CHECK ((department = ANY (ARRAY['ptaszarnia'::text, 'cites'::text, 'test'::text])));
alter table public.studies add constraint studies_kind_check CHECK ((kind = 'feeding'::text));
alter table public.studies add constraint studies_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 200)));
alter table public.studies add constraint studies_note_check CHECK ((char_length(note) <= 4000));
alter table public.studies add constraint studies_status_check CHECK ((status = ANY (ARRAY['active'::text, 'done'::text])));
alter table public.studies add constraint studies_unit_check CHECK ((unit = ANY (ARRAY['ml'::text, 'g'::text])));
alter table public.study_animals add constraint study_animals_animal_name_check CHECK ((char_length(animal_name) <= 400));
alter table public.study_animals add constraint study_animals_day1_no_check CHECK (((day1_no >= 0) AND (day1_no <= 9999)));
alter table public.study_entries add constraint study_entries_check CHECK (((given IS NOT NULL) OR (weight_g IS NOT NULL) OR (note IS NOT NULL)));
alter table public.study_entries add constraint study_entries_given_check CHECK (((given >= (0)::numeric) AND (given <= (100000)::numeric)));
alter table public.study_entries add constraint study_entries_note_check CHECK ((length(note) <= 4000));
alter table public.study_entries add constraint study_entries_slot_check CHECK ((slot ~ '^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$'::text));
alter table public.study_entries add constraint study_entries_weight_conf_check CHECK (((weight_conf >= 1) AND (weight_conf <= 3)));
alter table public.study_entries add constraint study_entries_weight_g_check CHECK (((weight_g > (0)::numeric) AND (weight_g <= (1000000)::numeric)));
alter table public.study_foods add constraint study_foods_dry_g_check CHECK (((dry_g >= (0)::numeric) AND (dry_g <= (100000)::numeric)));
alter table public.study_foods add constraint study_foods_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 200)));
alter table public.study_foods add constraint study_foods_note_check CHECK ((char_length(note) <= 4000));
alter table public.study_foods add constraint study_foods_water_ml_check CHECK (((water_ml >= (0)::numeric) AND (water_ml <= (100000)::numeric)));
alter table public.study_plans add constraint study_plans_amount_check CHECK (((amount >= (0)::numeric) AND (amount <= (100000)::numeric)));
alter table public.study_plans add constraint study_plans_amounts_check CHECK (((amounts IS NULL) OR ((cardinality(amounts) = cardinality(times)) AND (array_position(amounts, NULL::numeric) IS NULL) AND ((0)::numeric <= ALL (amounts)) AND ((100000)::numeric >= ALL (amounts)))));
alter table public.study_plans add constraint study_plans_check CHECK ((day_to >= day_from));
alter table public.study_plans add constraint study_plans_lead_check CHECK ((lead = ANY (ARRAY[0, 15, 30])));
alter table public.study_plans add constraint study_plans_remind_check CHECK ((cardinality(remind) <= 50));
alter table public.study_plans add constraint study_plans_times_check CHECK (((cardinality(times) >= 1) AND (cardinality(times) <= 24) AND (array_position(times, NULL::text) IS NULL) AND (array_to_string(times, ','::text) ~ '^([01]\d|2[0-3]):[0-5]\d(,([01]\d|2[0-3]):[0-5]\d)*$'::text)));

-- ===== Indexes =====

CREATE INDEX app_settings_updated_by_idx ON public.app_settings USING btree (updated_by);
CREATE INDEX bird_events_bird_id_idx ON public.bird_events USING btree (bird_id);
CREATE INDEX card_tags_created_by_idx ON public.card_tags USING btree (created_by);
CREATE UNIQUE INDEX card_tags_name ON public.card_tags USING btree (department, lower(btrim(name)));
CREATE INDEX change_log_actor_idx ON public.change_log USING btree (actor);
CREATE INDEX change_log_at_idx ON public.change_log USING btree (at DESC);
CREATE INDEX change_log_department_idx ON public.change_log USING btree (department);
CREATE INDEX collection_created_by_idx ON public.collection USING btree (created_by);
CREATE INDEX collection_department_idx ON public.collection USING btree (department);
CREATE INDEX collection_kw ON public.collection USING btree (lower(kw)) WHERE (kw <> ''::text);
CREATE UNIQUE INDEX collection_name_real ON public.collection USING btree (lower(btrim(name))) WHERE (department <> 'test'::text);
CREATE UNIQUE INDEX collection_name_test ON public.collection USING btree (lower(btrim(name))) WHERE (department = 'test'::text);
CREATE INDEX collection_species_idx ON public.collection USING btree (species_id);
CREATE INDEX collection_zims ON public.collection USING btree (lower(zims)) WHERE (zims <> ''::text);
CREATE INDEX comments_created_by_idx ON public.comments USING btree (created_by);
CREATE INDEX comments_parent_idx ON public.comments USING btree (parent_id);
CREATE INDEX comments_record_idx ON public.comments USING btree (record_id);
CREATE INDEX drugs_created_by_idx ON public.drugs USING btree (created_by);
CREATE INDEX drugs_department_idx ON public.drugs USING btree (department);
CREATE UNIQUE INDEX drugs_department_name ON public.drugs USING btree (department, lower(btrim(name)));
CREATE INDEX enclosures_created_by_idx ON public.enclosures USING btree (created_by);
CREATE INDEX enclosures_department_idx ON public.enclosures USING btree (department);
CREATE UNIQUE INDEX enclosures_name_real ON public.enclosures USING btree (lower(btrim(name))) WHERE (department <> 'test'::text);
CREATE UNIQUE INDEX enclosures_name_test ON public.enclosures USING btree (lower(btrim(name))) WHERE (department = 'test'::text);
CREATE INDEX enclosures_parent_idx ON public.enclosures USING btree (parent_id);
CREATE INDEX feedback_alerts_user_idx ON public.feedback_alerts USING btree (user_id);
CREATE INDEX feedback_comments_created_by_idx ON public.feedback_comments USING btree (created_by);
CREATE INDEX feedback_tasks_created_by_idx ON public.feedback_tasks USING btree (created_by);
CREATE INDEX feedback_thread ON public.feedback_comments USING btree (task_id, created_at);
CREATE INDEX feedback_watch_task ON public.feedback_watches USING btree (task_id);
CREATE INDEX my_notes_owner ON public.my_notes USING btree (created_by, event_at);
CREATE INDEX my_notes_shared ON public.my_notes USING gin (shared_with);
CREATE INDEX notify_subs_created_by ON public.notify_subs USING btree (created_by);
CREATE UNIQUE INDEX notify_subs_one ON public.notify_subs USING btree (user_id, kind, target) WHERE (kind <> 'once'::text);
CREATE INDEX notify_subs_target ON public.notify_subs USING btree (target);
CREATE INDEX photos_created_by_idx ON public.photos USING btree (created_by);
CREATE INDEX photos_owner_idx ON public.photos USING btree (owner_type, owner_id);
CREATE INDEX push_devices_user ON public.push_devices USING btree (user_id);
CREATE INDEX records_bird_idx ON public.records USING btree (lower(btrim(bird)));
CREATE INDEX records_created_by_idx ON public.records USING btree (created_by);
CREATE INDEX records_department_idx ON public.records USING btree (department);
CREATE INDEX records_event_at_idx ON public.records USING btree (event_at DESC);
CREATE INDEX records_species_idx ON public.records USING btree (species_id);
CREATE INDEX report_subs_created_by_idx ON public.report_subs USING btree (created_by);
CREATE INDEX species_created_by_idx ON public.species USING btree (created_by);
CREATE UNIQUE INDEX species_latin_uniq ON public.species USING btree (lower(btrim(latin))) WHERE (btrim(latin) <> ''::text);
CREATE INDEX studies_created_by_idx ON public.studies USING btree (created_by);
CREATE INDEX study_animals_animal_idx ON public.study_animals USING btree (animal_id);
CREATE INDEX study_animals_created_by_idx ON public.study_animals USING btree (created_by);
CREATE INDEX study_entries_created_by_idx ON public.study_entries USING btree (created_by);
CREATE INDEX study_entries_food_idx ON public.study_entries USING btree (study_id, food_id);
CREATE INDEX study_entries_participant_idx ON public.study_entries USING btree (study_id, participant_id, at);
CREATE INDEX study_foods_created_by_idx ON public.study_foods USING btree (created_by);
CREATE INDEX study_plans_created_by_idx ON public.study_plans USING btree (created_by);
CREATE INDEX study_plans_food_idx ON public.study_plans USING btree (study_id, food_id);
CREATE INDEX study_plans_study_idx ON public.study_plans USING btree (study_id, participant_id);

-- ===== Triggers =====

CREATE TRIGGER app_settings_stamp BEFORE INSERT OR UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION app.settings_stamp();
CREATE TRIGGER card_tag_gone AFTER DELETE ON public.card_tags FOR EACH ROW EXECUTE FUNCTION app.card_tag_gone();
CREATE TRIGGER change_log_ver BEFORE INSERT ON public.change_log FOR EACH ROW EXECUTE FUNCTION app.change_log_ver();
CREATE TRIGGER collection_drop_photos AFTER DELETE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER collection_locks BEFORE UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.row_locks();
CREATE TRIGGER collection_log AFTER INSERT OR DELETE OR UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER collection_sync AFTER UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.collection_sync();
CREATE TRIGGER collection_touch BEFORE UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER notify_queue AFTER UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.notify_queue();
CREATE TRIGGER zz_department BEFORE INSERT OR UPDATE ON public.collection FOR EACH ROW EXECUTE FUNCTION app.assign_department();
CREATE TRIGGER check_reply_owner BEFORE INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION app.check_reply_owner();
CREATE TRIGGER notify_queue AFTER INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION app.notify_queue();
CREATE TRIGGER drugs_drop_photos AFTER DELETE ON public.drugs FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER drugs_locks BEFORE UPDATE ON public.drugs FOR EACH ROW EXECUTE FUNCTION app.row_locks();
CREATE TRIGGER drugs_log AFTER INSERT OR DELETE OR UPDATE ON public.drugs FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER drugs_touch BEFORE UPDATE ON public.drugs FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER zz_department BEFORE INSERT OR UPDATE ON public.drugs FOR EACH ROW EXECUTE FUNCTION app.assign_department();
CREATE TRIGGER enclosures_drop_photos AFTER DELETE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER enclosures_locks BEFORE UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.row_locks();
CREATE TRIGGER enclosures_log AFTER INSERT OR DELETE OR UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER enclosures_no_cycle BEFORE INSERT OR UPDATE OF parent_id ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.enclosure_no_cycle();
CREATE TRIGGER enclosures_sync AFTER UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.enclosure_sync();
CREATE TRIGGER enclosures_touch BEFORE UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER notify_queue AFTER UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.notify_queue();
CREATE TRIGGER zz_department BEFORE INSERT OR UPDATE ON public.enclosures FOR EACH ROW EXECUTE FUNCTION app.assign_department();
CREATE TRIGGER feedback_alert AFTER INSERT ON public.feedback_comments FOR EACH ROW EXECUTE FUNCTION app.queue_feedback_alert();
CREATE TRIGGER feedback_comment_edited BEFORE UPDATE ON public.feedback_comments FOR EACH ROW EXECUTE FUNCTION app.feedback_comment_edited();
CREATE TRIGGER feedback_alert BEFORE INSERT OR DELETE OR UPDATE OF status ON public.feedback_tasks FOR EACH ROW EXECUTE FUNCTION app.queue_feedback_alert();
CREATE TRIGGER my_notes_touch BEFORE UPDATE ON public.my_notes FOR EACH ROW EXECUTE FUNCTION app.my_notes_touch();
CREATE TRIGGER photo_scope BEFORE INSERT ON public.photos FOR EACH ROW EXECUTE FUNCTION app.photo_scope();
CREATE TRIGGER photos_log AFTER INSERT OR DELETE ON public.photos FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER profiles_log AFTER INSERT OR DELETE OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER notify_queue AFTER INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION app.notify_queue();
CREATE TRIGGER records_drop_photos AFTER DELETE ON public.records FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER records_log AFTER INSERT OR DELETE OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER records_touch BEFORE UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER zz_department BEFORE INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION app.assign_department();
CREATE TRIGGER notify_queue AFTER UPDATE ON public.species FOR EACH ROW EXECUTE FUNCTION app.notify_queue();
CREATE TRIGGER species_drop_photos AFTER DELETE ON public.species FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER species_locks BEFORE UPDATE ON public.species FOR EACH ROW EXECUTE FUNCTION app.species_locks();
CREATE TRIGGER species_log AFTER INSERT OR DELETE OR UPDATE ON public.species FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER species_touch BEFORE UPDATE ON public.species FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER studies_log AFTER INSERT OR DELETE OR UPDATE ON public.studies FOR EACH ROW EXECUTE FUNCTION app.log_change();
CREATE TRIGGER zz_study_scope BEFORE INSERT OR UPDATE ON public.studies FOR EACH ROW EXECUTE FUNCTION app.study_scope();
CREATE TRIGGER zz_study_scope BEFORE INSERT OR UPDATE ON public.study_animals FOR EACH ROW EXECUTE FUNCTION app.study_scope();
CREATE TRIGGER study_entries_drop_photos AFTER DELETE ON public.study_entries FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER zz_study_scope BEFORE INSERT OR UPDATE ON public.study_entries FOR EACH ROW EXECUTE FUNCTION app.study_scope();
CREATE TRIGGER study_foods_drop_photos AFTER DELETE ON public.study_foods FOR EACH ROW EXECUTE FUNCTION app.drop_owner_photos();
CREATE TRIGGER zz_study_scope BEFORE INSERT OR UPDATE ON public.study_foods FOR EACH ROW EXECUTE FUNCTION app.study_scope();
CREATE TRIGGER zz_study_scope BEFORE INSERT OR UPDATE ON public.study_plans FOR EACH ROW EXECUTE FUNCTION app.study_scope();

-- ===== Foreign keys =====

alter table public.account_passwords add constraint account_passwords_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.app_settings add constraint app_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.bird_events add constraint bird_events_bird_id_fkey FOREIGN KEY (bird_id) REFERENCES birds(id) ON DELETE RESTRICT;
alter table public.card_tags add constraint card_tags_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.change_log add constraint change_log_actor_fkey FOREIGN KEY (actor) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.collection add constraint collection_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.collection add constraint collection_species_id_fkey FOREIGN KEY (species_id) REFERENCES species(id) ON DELETE SET NULL;
alter table public.comments add constraint comments_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.comments add constraint comments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE;
alter table public.comments add constraint comments_record_id_fkey FOREIGN KEY (record_id) REFERENCES records(id) ON DELETE CASCADE;
alter table public.department_members add constraint department_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.department_preferences add constraint department_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.drugs add constraint drugs_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.enclosures add constraint enclosures_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.enclosures add constraint enclosures_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES enclosures(id) ON DELETE SET NULL;
alter table public.feedback_alerts add constraint feedback_alerts_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.feedback_comments add constraint feedback_comments_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.feedback_comments add constraint feedback_comments_task_id_fkey FOREIGN KEY (task_id) REFERENCES feedback_tasks(id) ON DELETE CASCADE;
alter table public.feedback_tasks add constraint feedback_tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.feedback_watches add constraint feedback_watches_task_id_fkey FOREIGN KEY (task_id) REFERENCES feedback_tasks(id) ON DELETE CASCADE;
alter table public.feedback_watches add constraint feedback_watches_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.my_notes add constraint my_notes_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.notify_pause add constraint notify_pause_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.notify_subs add constraint notify_subs_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.notify_subs add constraint notify_subs_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.photos add constraint photos_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.push_devices add constraint push_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.records add constraint records_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.records add constraint records_species_id_fkey FOREIGN KEY (species_id) REFERENCES species(id) ON DELETE SET NULL;
alter table public.report_subs add constraint report_subs_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.species add constraint species_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.studies add constraint studies_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.study_animals add constraint study_animals_animal_id_fkey FOREIGN KEY (animal_id) REFERENCES collection(id) ON DELETE SET NULL;
alter table public.study_animals add constraint study_animals_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.study_animals add constraint study_animals_study_id_fkey FOREIGN KEY (study_id) REFERENCES studies(id) ON DELETE CASCADE;
alter table public.study_entries add constraint study_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.study_entries add constraint study_entries_study_id_fkey FOREIGN KEY (study_id) REFERENCES studies(id) ON DELETE CASCADE;
alter table public.study_entries add constraint study_entries_study_id_food_id_fkey FOREIGN KEY (study_id, food_id) REFERENCES study_foods(study_id, id);
alter table public.study_entries add constraint study_entries_study_id_participant_id_fkey FOREIGN KEY (study_id, participant_id) REFERENCES study_animals(study_id, id);
alter table public.study_foods add constraint study_foods_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.study_foods add constraint study_foods_study_id_fkey FOREIGN KEY (study_id) REFERENCES studies(id) ON DELETE CASCADE;
alter table public.study_plans add constraint study_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.study_plans add constraint study_plans_study_id_fkey FOREIGN KEY (study_id) REFERENCES studies(id) ON DELETE CASCADE;
alter table public.study_plans add constraint study_plans_study_id_food_id_fkey FOREIGN KEY (study_id, food_id) REFERENCES study_foods(study_id, id) ON DELETE SET NULL (food_id);
alter table public.study_plans add constraint study_plans_study_id_participant_id_fkey FOREIGN KEY (study_id, participant_id) REFERENCES study_animals(study_id, id) ON DELETE CASCADE;

-- ===== Row level security =====

alter table public.account_passwords enable row level security;
alter table public.app_settings enable row level security;
alter table public.bird_events enable row level security;
alter table public.birds enable row level security;
alter table public.card_tags enable row level security;
alter table public.change_log enable row level security;
alter table public.collection enable row level security;
alter table public.comments enable row level security;
alter table public.department_members enable row level security;
alter table public.department_preferences enable row level security;
alter table public.drugs enable row level security;
alter table public.enclosures enable row level security;
alter table public.feedback_alerts enable row level security;
alter table public.feedback_comments enable row level security;
alter table public.feedback_tasks enable row level security;
alter table public.feedback_watches enable row level security;
alter table public.my_notes enable row level security;
alter table public.notify_events enable row level security;
alter table public.notify_pause enable row level security;
alter table public.notify_sent enable row level security;
alter table public.notify_subs enable row level security;
alter table public.photos enable row level security;
alter table public.profiles enable row level security;
alter table public.push_devices enable row level security;
alter table public.records enable row level security;
alter table public.report_subs enable row level security;
alter table public.species enable row level security;
alter table public.studies enable row level security;
alter table public.study_animals enable row level security;
alter table public.study_entries enable row level security;
alter table public.study_foods enable row level security;
alter table public.study_plans enable row level security;

-- ===== Policies =====

create policy account_passwords_admin_read on public.account_passwords as permissive for select to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy test_closed on public.account_passwords as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy app_settings_delete on public.app_settings as permissive for delete to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy app_settings_insert on public.app_settings as permissive for insert to authenticated
  with check (( SELECT app.is_admin() AS is_admin));
create policy app_settings_read on public.app_settings as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy app_settings_update on public.app_settings as permissive for update to authenticated
  using (( SELECT app.is_admin() AS is_admin))
  with check (( SELECT app.is_admin() AS is_admin));
create policy test_read_only_delete on public.app_settings as restrictive for delete to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_insert on public.app_settings as restrictive for insert to authenticated
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_update on public.app_settings as restrictive for update to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy archived_birdhouse on public.bird_events as restrictive for all to authenticated
  using (('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check (('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy department_insert_events on public.bird_events as permissive for insert to authenticated
  with check ((( SELECT is_department_member() AS is_department_member) AND (author_id = ( SELECT auth.uid() AS uid)) AND ((photo_path IS NULL) OR (photo_path = ((((( SELECT auth.uid() AS uid))::text || '/events/'::text) || (id)::text) || '.jpg'::text)))));
create policy department_read_events on public.bird_events as permissive for select to authenticated
  using (( SELECT is_department_member() AS is_department_member));
create policy test_closed on public.bird_events as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy archived_birdhouse on public.birds as restrictive for all to authenticated
  using (('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check (('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy department_insert_birds on public.birds as permissive for insert to authenticated
  with check ((( SELECT is_department_member() AS is_department_member) AND (author_id = ( SELECT auth.uid() AS uid)) AND ((photo_path IS NULL) OR (photo_path = ((((( SELECT auth.uid() AS uid))::text || '/birds/'::text) || (id)::text) || '.jpg'::text)))));
create policy department_read_birds on public.birds as permissive for select to authenticated
  using (( SELECT is_department_member() AS is_department_member));
create policy test_closed on public.birds as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy card_tags_delete on public.card_tags as permissive for delete to authenticated
  using (( SELECT app.can_write() AS can_write));
create policy card_tags_read on public.card_tags as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy card_tags_update on public.card_tags as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy card_tags_write on public.card_tags as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy department_access on public.card_tags as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy account_audit_admin on public.change_log as restrictive for select to authenticated
  using (((entity <> 'profiles'::text) OR ( SELECT app.is_admin() AS is_admin)));
create policy change_log_delete on public.change_log as permissive for delete to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy change_log_read on public.change_log as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy department_access on public.change_log as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy collection_delete on public.collection as permissive for delete to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy collection_insert on public.collection as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy collection_read on public.collection as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy collection_update on public.collection as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy department_access on public.collection as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy comment_department on public.comments as restrictive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM records r
  WHERE (r.id = comments.record_id))))
  with check ((EXISTS ( SELECT 1
   FROM records r
  WHERE (r.id = comments.record_id))));
create policy comments_delete on public.comments as permissive for delete to public
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy comments_insert on public.comments as permissive for insert to public
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy comments_read on public.comments as permissive for select to public
  using (( SELECT app.can_read() AS can_read));
create policy department_member_self on public.department_members as permissive for select to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)));
create policy own_preferences on public.department_preferences as permissive for all to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)));
create policy test_read_only_delete on public.department_preferences as restrictive for delete to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_insert on public.department_preferences as restrictive for insert to authenticated
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_update on public.department_preferences as restrictive for update to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy department_access on public.drugs as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy drugs_delete on public.drugs as permissive for delete to public
  using (( SELECT app.is_admin() AS is_admin));
create policy drugs_insert on public.drugs as permissive for insert to public
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy drugs_read on public.drugs as permissive for select to public
  using (( SELECT app.can_read() AS can_read));
create policy drugs_update on public.drugs as permissive for update to public
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy department_access on public.enclosures as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy enclosures_delete on public.enclosures as permissive for delete to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy enclosures_insert on public.enclosures as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy enclosures_read on public.enclosures as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy enclosures_update on public.enclosures as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy feedback_delete on public.feedback_comments as permissive for delete to authenticated
  using (((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))) OR ( SELECT app.is_admin() AS is_admin)));
create policy feedback_edit on public.feedback_comments as permissive for update to authenticated
  using ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))))
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy feedback_read on public.feedback_comments as permissive for select to authenticated
  using ((( SELECT app.can_read() AS can_read) AND (EXISTS ( SELECT 1
   FROM feedback_tasks t
  WHERE (t.id = feedback_comments.task_id)))));
create policy feedback_write on public.feedback_comments as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM feedback_tasks t
  WHERE ((t.id = feedback_comments.task_id) AND (NOT t.archived))))));
create policy test_closed on public.feedback_comments as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy feedback_delete on public.feedback_tasks as permissive for delete to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy feedback_read on public.feedback_tasks as permissive for select to authenticated
  using ((( SELECT app.can_read() AS can_read) AND ((NOT archived) OR ( SELECT app.is_admin() AS is_admin))));
create policy feedback_status on public.feedback_tasks as permissive for update to authenticated
  using (( SELECT app.is_admin() AS is_admin))
  with check (( SELECT app.is_admin() AS is_admin));
create policy feedback_write on public.feedback_tasks as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)) AND (status = 'new'::text)));
create policy test_closed on public.feedback_tasks as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_closed on public.feedback_watches as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy watch_own on public.feedback_watches as permissive for all to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read) AND ((task_id IS NOT NULL) OR ( SELECT app.is_admin() AS is_admin))));
create policy my_notes_delete on public.my_notes as permissive for delete to authenticated
  using ((( SELECT app.can_read() AS can_read) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy my_notes_insert on public.my_notes as permissive for insert to authenticated
  with check ((( SELECT app.can_read() AS can_read) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy my_notes_read on public.my_notes as permissive for select to authenticated
  using ((( SELECT app.can_read() AS can_read) AND ((created_by = ( SELECT auth.uid() AS uid)) OR (( SELECT auth.uid() AS uid) = ANY (shared_with)))));
create policy my_notes_update on public.my_notes as permissive for update to authenticated
  using ((( SELECT app.can_read() AS can_read) AND (created_by = ( SELECT auth.uid() AS uid))))
  with check ((( SELECT app.can_read() AS can_read) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy test_scope on public.my_notes as restrictive for all to authenticated
  using ((test = ( SELECT app.in_test() AS in_test)))
  with check ((test = ( SELECT app.in_test() AS in_test)));
create policy notify_pause_own on public.notify_pause as permissive for all to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)));
create policy test_read_only_delete on public.notify_pause as restrictive for delete to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_insert on public.notify_pause as restrictive for insert to authenticated
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_update on public.notify_pause as restrictive for update to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy notify_subs_delete on public.notify_subs as permissive for delete to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid))));
create policy notify_subs_insert on public.notify_subs as permissive for insert to authenticated
  with check (((created_by = ( SELECT auth.uid() AS uid)) AND (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)) OR (( SELECT app.can_write() AS can_write) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = notify_subs.user_id) AND p.active)))))));
create policy notify_subs_read on public.notify_subs as permissive for select to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid))) AND ( SELECT app.can_read() AS can_read)));
create policy notify_subs_update on public.notify_subs as permissive for update to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR ((created_by = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_write() AS can_write))))
  with check ((((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)) OR ((created_by = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_write() AS can_write))));
create policy test_recipient on public.notify_subs as restrictive for insert to authenticated
  with check (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = notify_subs.user_id) AND (p.test_mode = ( SELECT app.in_test() AS in_test)))))));
create policy test_scope on public.notify_subs as restrictive for all to authenticated
  using ((test = ( SELECT app.in_test() AS in_test)))
  with check ((test = ( SELECT app.in_test() AS in_test)));
create policy photo_department on public.photos as restrictive for all to authenticated
  using (((department IS NULL) OR (department = ANY (( SELECT app.active_departments() AS active_departments)::text[]))))
  with check (((department IS NULL) OR (department = ANY (( SELECT app.active_departments() AS active_departments)::text[]))));
create policy photos_delete on public.photos as permissive for delete to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy photos_insert on public.photos as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)) AND (split_part(path, '/'::text, 1) = (( SELECT auth.uid() AS uid))::text)));
create policy photos_read on public.photos as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy photos_update_pos on public.photos as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy test_own_delete on public.photos as restrictive for delete to authenticated
  using (((NOT ( SELECT app.in_test() AS in_test)) OR (department = 'test'::text)));
create policy test_own_insert on public.photos as restrictive for insert to authenticated
  with check (((NOT ( SELECT app.in_test() AS in_test)) OR (department = 'test'::text)));
create policy test_own_update on public.photos as restrictive for update to authenticated
  using (((NOT ( SELECT app.in_test() AS in_test)) OR (department = 'test'::text)));
create policy profile_department on public.profiles as restrictive for select to authenticated
  using (((id = ( SELECT auth.uid() AS uid)) OR
CASE
    WHEN ( SELECT app.in_test() AS in_test) THEN test_mode
    ELSE (( SELECT app.is_admin() AS is_admin) OR (departments && ( SELECT app.active_departments() AS active_departments)))
END));
create policy profiles_read on public.profiles as permissive for select to authenticated
  using ((( SELECT app.can_read() AS can_read) OR (id = ( SELECT auth.uid() AS uid))));
create policy push_devices_own on public.push_devices as permissive for all to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT app.can_read() AS can_read)));
create policy department_access on public.records as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy records_delete on public.records as permissive for delete to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy records_insert on public.records as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy records_read on public.records as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy records_update on public.records as permissive for update to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))))
  with check (( SELECT app.can_write() AS can_write));
create policy report_subs_admin on public.report_subs as permissive for all to authenticated
  using (( SELECT app.is_admin() AS is_admin))
  with check (( SELECT app.is_admin() AS is_admin));
create policy test_closed on public.report_subs as restrictive for all to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)))
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy species_delete on public.species as permissive for delete to authenticated
  using (( SELECT app.is_admin() AS is_admin));
create policy species_insert on public.species as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy species_read on public.species as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy species_update on public.species as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy test_read_only_delete on public.species as restrictive for delete to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_insert on public.species as restrictive for insert to authenticated
  with check ((NOT ( SELECT app.in_test() AS in_test)));
create policy test_read_only_update on public.species as restrictive for update to authenticated
  using ((NOT ( SELECT app.in_test() AS in_test)));
create policy department_access on public.studies as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy studies_delete on public.studies as permissive for delete to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy studies_insert on public.studies as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy studies_read on public.studies as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy studies_update on public.studies as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy department_access on public.study_animals as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy study_animals_delete on public.study_animals as permissive for delete to authenticated
  using (( SELECT app.can_write() AS can_write));
create policy study_animals_insert on public.study_animals as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy study_animals_read on public.study_animals as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy study_animals_update on public.study_animals as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy department_access on public.study_entries as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy study_entries_delete on public.study_entries as permissive for delete to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy study_entries_insert on public.study_entries as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy study_entries_read on public.study_entries as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy study_entries_update on public.study_entries as permissive for update to authenticated
  using ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))))
  with check ((( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid)))));
create policy department_access on public.study_foods as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy study_foods_delete on public.study_foods as permissive for delete to authenticated
  using (( SELECT app.can_write() AS can_write));
create policy study_foods_insert on public.study_foods as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy study_foods_read on public.study_foods as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy study_foods_update on public.study_foods as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy department_access on public.study_plans as restrictive for all to authenticated
  using ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])))
  with check ((department = ANY (( SELECT app.active_departments() AS active_departments)::text[])));
create policy study_plans_delete on public.study_plans as permissive for delete to authenticated
  using (( SELECT app.can_write() AS can_write));
create policy study_plans_insert on public.study_plans as permissive for insert to authenticated
  with check ((( SELECT app.can_write() AS can_write) AND (created_by = ( SELECT auth.uid() AS uid))));
create policy study_plans_read on public.study_plans as permissive for select to authenticated
  using (( SELECT app.can_read() AS can_read));
create policy study_plans_update on public.study_plans as permissive for update to authenticated
  using (( SELECT app.can_write() AS can_write))
  with check (( SELECT app.can_write() AS can_write));
create policy backup_one_legacy_photo on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'bird-photos'::text) AND (id = 'aab6dc27-43c6-4d80-9049-c071f3ae37d0'::uuid) AND (version = '617bb181-fa08-4f3a-b23c-69831897ebc6'::text) AND (( SELECT auth.uid() AS uid) = '81ebd92c-514d-4f61-a826-87c5456f7762'::uuid) AND ( SELECT app.can_read() AS can_read) AND ('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[]))));
create policy department_cleanup_photos on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'bird-photos'::text) AND ( SELECT is_department_member() AS is_department_member) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (NOT (EXISTS ( SELECT 1
   FROM birds
  WHERE (birds.photo_path = objects.name)))) AND (NOT (EXISTS ( SELECT 1
   FROM bird_events
  WHERE (bird_events.photo_path = objects.name))))));
create policy department_read_photos on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'bird-photos'::text) AND ( SELECT is_department_member() AS is_department_member)));
create policy department_upload_photos on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'bird-photos'::text) AND ( SELECT is_department_member() AS is_department_member) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND ((storage.foldername(name))[2] = ANY (ARRAY['birds'::text, 'events'::text])) AND (cardinality(storage.foldername(name)) = 2) AND (storage.extension(name) = 'jpg'::text)));
create policy journal_photos_delete on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'journal-photos'::text) AND (( SELECT app.is_admin() AS is_admin) OR (( SELECT app.can_write() AS can_write) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)))));
create policy journal_photos_insert on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'journal-photos'::text) AND ( SELECT app.can_write() AS can_write) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}(_t)?\.jpg$'::text)));
create policy journal_photos_read on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'journal-photos'::text) AND ( SELECT app.can_read() AS can_read)));
create policy media_department_delete on storage.objects as restrictive for delete to authenticated
  using (
CASE bucket_id
    WHEN 'journal-photos'::text THEN (EXISTS ( SELECT 1
       FROM photos p
      WHERE (p.path = regexp_replace(objects.name, '_t\.jpg$'::text, '.jpg'::text))))
    WHEN 'bird-photos'::text THEN ('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[]))
    ELSE true
END);
create policy media_department_read on storage.objects as restrictive for select to authenticated
  using (
CASE bucket_id
    WHEN 'journal-photos'::text THEN (EXISTS ( SELECT 1
       FROM photos p
      WHERE (p.path = regexp_replace(objects.name, '_t\.jpg$'::text, '.jpg'::text))))
    WHEN 'bird-photos'::text THEN ('ptaszarnia'::text = ANY (( SELECT app.active_departments() AS active_departments)::text[]))
    ELSE true
END);
create policy test_media_delete on storage.objects as restrictive for delete to authenticated
  using (((NOT ( SELECT app.in_test() AS in_test)) OR ((bucket_id = 'journal-photos'::text) AND (EXISTS ( SELECT 1
   FROM photos p
  WHERE ((p.department = 'test'::text) AND (p.path = regexp_replace(objects.name, '_t\.jpg$'::text, '.jpg'::text))))))));

-- ===== Rights =====

revoke all on all tables in schema public, app from public, anon, authenticated;
revoke all on all functions in schema public, app from public, anon, authenticated;
grant select on public.account_passwords to authenticated;
grant maintain, references, trigger, truncate on public.account_passwords to service_role;
grant delete, insert, select, update on public.app_settings to authenticated;
grant maintain, references, trigger, truncate on public.app_settings to service_role;
grant select on public.bird_events to authenticated;
grant maintain, references, trigger, truncate on public.bird_events to service_role;
grant select on public.birds to authenticated;
grant maintain, references, trigger, truncate on public.birds to service_role;
grant delete, select on public.card_tags to authenticated;
grant maintain, references, trigger, truncate on public.card_tags to service_role;
grant maintain, references, trigger, truncate on public.change_log to anon;
grant delete, maintain, references, select, trigger, truncate on public.change_log to authenticated;
grant maintain, references, select, trigger, truncate on public.change_log to service_role;
grant maintain, references, trigger, truncate on public.collection to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.collection to authenticated;
grant maintain, references, select, trigger, truncate on public.collection to service_role;
grant maintain, references, trigger, truncate on public.comments to anon;
grant delete, insert, maintain, references, select, trigger, truncate on public.comments to authenticated;
grant maintain, references, select, trigger, truncate on public.comments to service_role;
grant maintain, references, trigger, truncate on public.department_members to service_role;
grant insert, select, update on public.department_preferences to authenticated;
grant maintain, references, trigger, truncate on public.department_preferences to service_role;
grant maintain, references, trigger, truncate on public.drugs to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.drugs to authenticated;
grant maintain, references, trigger, truncate on public.drugs to service_role;
grant maintain, references, trigger, truncate on public.enclosures to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.enclosures to authenticated;
grant maintain, references, select, trigger, truncate on public.enclosures to service_role;
grant delete, maintain, references, select, trigger, truncate on public.feedback_alerts to service_role;
grant delete, select on public.feedback_comments to authenticated;
grant maintain, references, trigger, truncate on public.feedback_comments to service_role;
grant delete, select on public.feedback_tasks to authenticated;
grant maintain, references, trigger, truncate on public.feedback_tasks to service_role;
grant delete, select on public.feedback_watches to authenticated;
grant maintain, references, trigger, truncate on public.feedback_watches to service_role;
grant delete, select on public.my_notes to authenticated;
grant maintain, references, trigger, truncate on public.my_notes to service_role;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.notify_events to service_role;
grant delete, insert, select, update on public.notify_pause to authenticated;
grant maintain, references, trigger, truncate on public.notify_pause to service_role;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.notify_sent to service_role;
grant delete, insert, select, update on public.notify_subs to authenticated;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.notify_subs to service_role;
grant maintain, references, trigger, truncate on public.photos to anon;
grant delete, insert, maintain, references, select, trigger, truncate on public.photos to authenticated;
grant maintain, references, trigger, truncate on public.photos to service_role;
grant maintain, references, trigger, truncate on public.profiles to anon;
grant maintain, references, select, trigger, truncate on public.profiles to authenticated;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.profiles to service_role;
grant delete, insert, select, update on public.push_devices to authenticated;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.push_devices to service_role;
grant maintain, references, trigger, truncate on public.records to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.records to authenticated;
grant maintain, references, select, trigger, truncate on public.records to service_role;
grant delete, insert, select on public.report_subs to authenticated;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.report_subs to service_role;
grant maintain, references, trigger, truncate on public.species to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.species to authenticated;
grant maintain, references, select, trigger, truncate on public.species to service_role;
grant delete, insert, select, update on public.studies to authenticated;
grant maintain, references, select, trigger, truncate on public.studies to service_role;
grant delete, insert, select, update on public.study_animals to authenticated;
grant maintain, references, select, trigger, truncate on public.study_animals to service_role;
grant delete, insert, select, update on public.study_entries to authenticated;
grant maintain, references, select, trigger, truncate on public.study_entries to service_role;
grant delete, insert, select, update on public.study_foods to authenticated;
grant maintain, references, select, trigger, truncate on public.study_foods to service_role;
grant delete, insert, select, update on public.study_plans to authenticated;
grant maintain, references, select, trigger, truncate on public.study_plans to service_role;
grant insert (id, bird_id, type, event_at, note, details, quantity, photo_path) on public.bird_events to authenticated;
grant insert (id, tag, name, place, note, photo_path) on public.birds to authenticated;
grant insert (department, name, color, sort, created_by) on public.card_tags to authenticated;
grant update (name, color, sort) on public.card_tags to authenticated;
grant update (tags, zims, kw, state, state_at, state_rec) on public.collection to authenticated;
grant select (user_id) on public.department_members to authenticated;
grant insert (task_id, body, pictures) on public.feedback_comments to authenticated;
grant update (body) on public.feedback_comments to authenticated;
grant insert (kind, body, pictures) on public.feedback_tasks to authenticated;
grant update (status, archived) on public.feedback_tasks to authenticated;
grant insert (task_id) on public.feedback_watches to authenticated;
grant insert (id, created_by, department, type, species_id, bird, event_at, f, note, shared_with) on public.my_notes to authenticated;
grant update (department, species_id, bird, event_at, f, note, shared_with) on public.my_notes to authenticated;
grant update (pos) on public.photos to authenticated;
grant update (email, departments, kinds, freq, weekday, month_day, hour, lang, active, include_inventory, include_dev) on public.report_subs to authenticated;
grant execute on function app.active_departments() to authenticated;
grant execute on function app.assign_department() to public;
grant execute on function app.can_read() to anon;
grant execute on function app.can_read() to authenticated;
grant execute on function app.can_write() to anon;
grant execute on function app.can_write() to authenticated;
grant execute on function app.change_log_ver() to public;
grant execute on function app.check_reply_owner() to public;
grant execute on function app.collection_sync() to public;
grant execute on function app.drop_owner_photos() to public;
grant execute on function app.enclosure_no_cycle() to public;
grant execute on function app.in_test() to authenticated;
grant execute on function app.is_admin() to anon;
grant execute on function app.is_admin() to authenticated;
grant execute on function app.my_role() to anon;
grant execute on function app.my_role() to authenticated;
grant execute on function app.photo_scope() to public;
grant execute on function app.row_locks() to public;
grant execute on function app.settings_stamp() to public;
grant execute on function app.species_locks() to public;
grant execute on function app.study_scope() to public;
grant execute on function app.touch() to public;
grant execute on function app.valid_feedback_images(text[]) to authenticated;
grant execute on function claim_first_admin(text) to authenticated;
grant execute on function is_department_member() to authenticated;
grant execute on function journal_has_admin() to authenticated;
grant execute on function my_note_remind(uuid,boolean) to authenticated;
grant execute on function notify_keys() to service_role;
grant execute on function split_collection_group_v2(uuid,timestamp with time zone,jsonb,boolean) to authenticated;
grant execute on function split_collection_group(uuid,timestamp with time zone,jsonb) to authenticated;
grant usage on schema app to anon;
grant usage on schema app to authenticated;

-- ===== Realtime =====

alter publication supabase_realtime add table public.app_settings;
alter publication supabase_realtime add table public.card_tags;
alter publication supabase_realtime add table public.change_log;
alter publication supabase_realtime add table public.collection;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.department_preferences;
alter publication supabase_realtime add table public.drugs;
alter publication supabase_realtime add table public.enclosures;
alter publication supabase_realtime add table public.my_notes;
alter publication supabase_realtime add table public.photos;
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.records;
alter publication supabase_realtime add table public.species;
alter publication supabase_realtime add table public.studies;
alter publication supabase_realtime add table public.study_animals;
alter publication supabase_realtime add table public.study_entries;
alter publication supabase_realtime add table public.study_foods;
alter publication supabase_realtime add table public.study_plans;

-- ===== Storage buckets =====

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('bird-photos', 'bird-photos', 'f', '358400', '{image/jpeg}') on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('journal-photos', 'journal-photos', 'f', '10485760', '{image/jpeg}') on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('report-inventory', 'report-inventory', 'f', NULL, '{application/vnd.openxmlformats-officedocument.spreadsheetml.sheet}') on conflict (id) do nothing;
