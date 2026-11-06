-- 1. Featured stories: a newsroom owner can pin up to 3 of their stories to
--    the top of their newsroom page, whatever their publication date.
-- 2. Newsroom location: owners can change their newsroom's location, chosen
--    from a fixed list (European countries, plus Europe and International).
-- Safe to run more than once.

-- ---------- Featured stories ----------

ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS featured_at timestamptz;

CREATE INDEX IF NOT EXISTS stories_featured_idx
  ON public.stories (newsroom_id)
  WHERE featured_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.limit_featured_stories()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- A hidden story can't stay featured.
  IF NEW.is_hidden THEN
    NEW.featured_at := NULL;
  END IF;

  IF NEW.featured_at IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.featured_at IS NULL)
     AND (
       SELECT count(*) FROM public.stories s
        WHERE s.newsroom_id = NEW.newsroom_id
          AND s.featured_at IS NOT NULL
          AND s.id <> NEW.id
     ) >= 3 THEN
    RAISE EXCEPTION 'You can feature up to 3 stories. Unfeature one first.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.limit_featured_stories() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS limit_featured_stories ON public.stories;
CREATE TRIGGER limit_featured_stories
  BEFORE INSERT OR UPDATE OF featured_at, is_hidden ON public.stories
  FOR EACH ROW EXECUTE FUNCTION public.limit_featured_stories();

-- ---------- Newsroom locations ----------

-- Keep in sync with src/lib/locations.ts.
CREATE OR REPLACE FUNCTION public.newsroom_location_options()
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT ARRAY[
    'Europe', 'International',
    'Albania', 'Andorra', 'Armenia', 'Austria', 'Azerbaijan', 'Belarus', 'Belgium',
    'Bosnia and Herzegovina', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark',
    'Estonia', 'Finland', 'France', 'Georgia', 'Germany', 'Greece', 'Hungary', 'Iceland',
    'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Liechtenstein', 'Lithuania', 'Luxembourg',
    'Malta', 'Moldova', 'Monaco', 'Montenegro', 'Netherlands', 'North Macedonia', 'Norway',
    'Poland', 'Portugal', 'Romania', 'Russia', 'San Marino', 'Serbia', 'Slovakia',
    'Slovenia', 'Spain', 'Sweden', 'Switzerland', 'Turkey', 'Ukraine', 'United Kingdom',
    'Vatican City'
  ]::text[];
$$;

-- Owners may now also change `location`, but only to a value from the list.
CREATE OR REPLACE FUNCTION public.guard_newsroom_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  allowed text[] := ARRAY['content_mode', 'newsletter_url', 'support_url', 'social_links', 'location', 'updated_at'];
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF (to_jsonb(NEW) - allowed) IS DISTINCT FROM (to_jsonb(OLD) - allowed) THEN
      RAISE EXCEPTION 'Newsroom owners can only change content mode, location and profile links';
    END IF;
    IF NEW.location IS DISTINCT FROM OLD.location
       AND NOT (NEW.location = ANY (public.newsroom_location_options())) THEN
      RAISE EXCEPTION 'Please choose a location from the list';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_newsroom_owner_update() FROM PUBLIC, anon, authenticated;
