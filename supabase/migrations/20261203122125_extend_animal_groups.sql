-- Permit the zoo journal to identify reptiles and invertebrates without classifying them as birds.
do $$
declare definition text;
begin
  definition := pg_get_functiondef('app._ai_species(jsonb)'::regprocedure);
  if strpos(definition, 'not in (''bird'',''mammal'')') = 0 then
    raise exception 'Unexpected species group validation';
  end if;
  definition := replace(definition,
    'not in (''bird'',''mammal'')',
    'not in (''bird'',''mammal'',''reptile'',''invertebrate'')');
  definition := replace(definition,
    'group: bird or mammal',
    'group: bird, mammal, reptile or invertebrate');
  execute definition;
end $$;
