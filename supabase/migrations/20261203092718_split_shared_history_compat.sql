-- Older clients preserve the same shared history while using their existing three-argument call.
create or replace function public.split_collection_group(p_id uuid, p_version timestamptz, p_counts jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select public.split_collection_group_v2(p_id, p_version, p_counts, false) $$;
