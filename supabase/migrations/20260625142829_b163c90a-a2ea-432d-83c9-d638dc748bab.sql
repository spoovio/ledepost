GRANT SELECT ON public.newsrooms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsrooms TO authenticated;
GRANT ALL ON public.newsrooms TO service_role;