-- Extend the supported species groups without changing existing species or access policies.
do $$
declare
  definition text;
  old_groups text := 'not in (''bird'',''mammal'',''reptile'',''invertebrate'')';
  new_groups text := 'not in (''bird'',''mammal'',''reptile'',''amphibian'',''fish'',''invertebrate'')';
  old_message text := 'group: bird, mammal, reptile or invertebrate';
  new_message text := 'group: bird, mammal, reptile, amphibian, fish or invertebrate';
  old_gap text := 'case when coalesce(s.info->>''group'',''bird'') = ''bird'' then ''incub_days'' else ''gest_days'' end';
  new_gap text := 'case coalesce(s.info->>''group'',''bird'') when ''bird'' then ''incub_days'' when ''mammal'' then ''gest_days'' end';
begin
  definition := pg_get_functiondef('app._ai_species(jsonb)'::regprocedure);
  if strpos(definition, old_groups) > 0 and strpos(definition, old_message) > 0 then
    execute replace(replace(definition, old_groups, new_groups), old_message, new_message);
  elsif strpos(definition, new_groups) = 0 or strpos(definition, new_message) = 0 then
    raise exception 'Unexpected species group validation';
  end if;
  -- Like the journal, AI missing-data hints require gestation only for mammals.
  definition := pg_get_functiondef('app.ai_ls(text)'::regprocedure);
  if strpos(definition, old_gap) > 0 then
    execute replace(definition, old_gap, new_gap);
  elsif strpos(definition, new_gap) = 0 then
    raise exception 'Unexpected species reproduction gaps definition';
  end if;
end $$;
