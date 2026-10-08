
-- Follower count visible to newsroom owners only
CREATE OR REPLACE FUNCTION public.newsroom_follower_count(_newsroom_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _slug text;
  _count integer;
BEGIN
  IF NOT public.is_newsroom_owner(auth.uid(), _newsroom_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT slug INTO _slug FROM public.newsrooms WHERE id = _newsroom_id;
  IF _slug IS NULL THEN RETURN 0; END IF;
  SELECT count(*) INTO _count FROM public.user_follows WHERE newsroom_slug = _slug;
  RETURN _count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.newsroom_follower_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.newsroom_follower_count(uuid) TO authenticated;

-- Feedback table
CREATE TABLE public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone signed in can submit feedback"
ON public.feedback FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND length(trim(message)) > 0 AND length(message) <= 2000);

CREATE POLICY "Admins can view all feedback"
ON public.feedback FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete feedback"
ON public.feedback FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
