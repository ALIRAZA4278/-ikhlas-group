-- New closing status for junk sign-ups. Must commit before anything uses it, so it has its own migration.
alter type public.lead_status add value if not exists 'spam';
