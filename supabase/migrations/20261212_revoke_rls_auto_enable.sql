-- rls_auto_enable is the event-trigger function behind ensure_rls (turns on RLS for new tables).
-- Nobody needs to call it through the API: an event trigger fires without the EXECUTE privilege.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
