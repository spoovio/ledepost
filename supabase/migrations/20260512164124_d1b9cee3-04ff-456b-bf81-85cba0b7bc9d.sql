GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO anon, authenticated;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS bio;