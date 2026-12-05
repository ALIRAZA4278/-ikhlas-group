-- Newer Supabase projects no longer auto-grant table access to the API roles.
-- Restore the standard Supabase grants. RLS is ON for every public table, so row access
-- is still decided by the policies in rls_storage / admin_crm.
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;
