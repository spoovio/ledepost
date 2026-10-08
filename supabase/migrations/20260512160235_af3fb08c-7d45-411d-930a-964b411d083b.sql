
GRANT SELECT ON public.newsrooms TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsrooms TO service_role;

GRANT SELECT ON public.stories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stories TO service_role;
