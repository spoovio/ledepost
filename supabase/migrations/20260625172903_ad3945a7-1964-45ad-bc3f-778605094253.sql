CREATE OR REPLACE FUNCTION public.claimed_newsroom_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT newsroom_id FROM public.newsroom_members WHERE is_owner = true;
$$;

GRANT EXECUTE ON FUNCTION public.claimed_newsroom_ids() TO authenticated, anon;