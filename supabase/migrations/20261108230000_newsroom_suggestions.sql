-- Suggestions: a newsroom owner recommends up to 6 stories by other newsrooms,
-- shown in a "Suggestions" tab on their newsroom page.
--
-- Rows are added only by the add-newsroom-suggestion edge function, which
-- fills in the title, summary, image and source from the story itself (like
-- must_reads), so owners can't put forged titles under someone else's name.
-- Owners can reorder (position) and remove their suggestions.
-- Suggestions are kept until the owner removes them; the 3-month story
-- retention doesn't apply to them. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.newsroom_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  -- Set when the story is (still) on Ledepost.
  story_slug text REFERENCES public.stories(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  -- Set when the story's newsroom is on Ledepost.
  source_newsroom_id uuid REFERENCES public.newsrooms(id) ON DELETE SET NULL,
  source_name text NOT NULL,
  url text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  image_url text,
  published_at timestamptz,
  position integer NOT NULL DEFAULT 0,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT newsroom_suggestions_unique_url UNIQUE (newsroom_id, url),
  CONSTRAINT newsroom_suggestions_not_self CHECK (source_newsroom_id IS NULL OR source_newsroom_id <> newsroom_id),
  CONSTRAINT newsroom_suggestions_title_len CHECK (length(title) BETWEEN 1 AND 500),
  CONSTRAINT newsroom_suggestions_summary_len CHECK (length(summary) <= 1000),
  CONSTRAINT newsroom_suggestions_source_len CHECK (length(source_name) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS newsroom_suggestions_newsroom_idx ON public.newsroom_suggestions (newsroom_id, position);
CREATE INDEX IF NOT EXISTS newsroom_suggestions_story_idx ON public.newsroom_suggestions (story_slug);
CREATE INDEX IF NOT EXISTS newsroom_suggestions_source_idx ON public.newsroom_suggestions (source_newsroom_id);
CREATE INDEX IF NOT EXISTS newsroom_suggestions_added_by_idx ON public.newsroom_suggestions (added_by);

-- At most 6 per newsroom; links must be web addresses.
CREATE OR REPLACE FUNCTION public.check_newsroom_suggestion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_web_url(NEW.url) THEN
    RAISE EXCEPTION 'The link must start with https:// or http://';
  END IF;
  IF NEW.image_url IS NOT NULL AND NOT public.is_web_url(NEW.image_url) THEN
    NEW.image_url := NULL;
  END IF;
  IF TG_OP = 'INSERT' THEN
    PERFORM pg_advisory_xact_lock(hashtext('newsroom_suggestions:' || NEW.newsroom_id::text));
    IF (SELECT count(*) FROM public.newsroom_suggestions WHERE newsroom_id = NEW.newsroom_id) >= 6 THEN
      RAISE EXCEPTION 'You can suggest up to 6 stories. Remove one first.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.check_newsroom_suggestion() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS check_newsroom_suggestion ON public.newsroom_suggestions;
CREATE TRIGGER check_newsroom_suggestion
  BEFORE INSERT OR UPDATE ON public.newsroom_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.check_newsroom_suggestion();

ALTER TABLE public.newsroom_suggestions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.newsroom_suggestions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.newsroom_suggestions TO anon, authenticated;
GRANT DELETE ON public.newsroom_suggestions TO authenticated;
GRANT UPDATE (position) ON public.newsroom_suggestions TO authenticated;
GRANT ALL ON public.newsroom_suggestions TO service_role;

DROP POLICY IF EXISTS "Suggestions are public" ON public.newsroom_suggestions;
CREATE POLICY "Suggestions are public" ON public.newsroom_suggestions
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Owners reorder suggestions" ON public.newsroom_suggestions;
CREATE POLICY "Owners reorder suggestions" ON public.newsroom_suggestions
  FOR UPDATE TO authenticated
  USING (public.is_newsroom_owner((select auth.uid()), newsroom_id))
  WITH CHECK (public.is_newsroom_owner((select auth.uid()), newsroom_id));

DROP POLICY IF EXISTS "Owners remove suggestions" ON public.newsroom_suggestions;
CREATE POLICY "Owners remove suggestions" ON public.newsroom_suggestions
  FOR DELETE TO authenticated
  USING (public.is_newsroom_owner((select auth.uid()), newsroom_id));
