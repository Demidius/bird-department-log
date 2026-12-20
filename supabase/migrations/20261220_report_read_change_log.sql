-- The e-mail report (edge function 'report', service_role) reads development notes for «Zmiany w aplikacji».
-- Without this grant the query failed with «permission denied», the section was silently dropped
-- and a report with only «Zmiany w aplikacji» arrived empty.
grant select on table public.change_log to service_role;
