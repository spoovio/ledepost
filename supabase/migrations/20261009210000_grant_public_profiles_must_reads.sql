-- New tables in this project don't get API permissions automatically.
-- Visitors can read public profiles and lists (row security still limits them to public ones).
GRANT SELECT ON public.public_profiles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.public_profiles TO authenticated;

GRANT SELECT ON public.must_reads TO anon, authenticated;
GRANT INSERT, DELETE ON public.must_reads TO authenticated;
GRANT UPDATE (note, position) ON public.must_reads TO authenticated;

-- Not needed by the site.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON public.public_profiles, public.must_reads FROM anon, authenticated;
