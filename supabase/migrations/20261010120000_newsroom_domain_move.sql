-- Lets a newsroom owner move their newsroom to a new website domain.
--
-- 1. The owner asks for the move in the dashboard (request_newsroom_move).
--    It is stored as newsrooms.pending_website; nothing changes publicly.
-- 2. The owner changes their login email to an address on the new domain.
--    Supabase only applies that change once they click the confirmation
--    link sent to the new address, which proves they control that domain.
-- 3. When the confirmed email lands on auth.users, the trigger below swaps
--    the newsroom's website to the pending one, logs the move for the
--    admins and notifies them in the app (the scraper may need new feed
--    settings, which only admins can change).
-- Safe to run more than once.

ALTER TABLE public.newsrooms
  ADD COLUMN IF NOT EXISTS pending_website text,
  ADD COLUMN IF NOT EXISTS pending_website_requested_at timestamptz;

ALTER TABLE public.newsrooms
  DROP CONSTRAINT IF EXISTS newsrooms_pending_website_https,
  ADD CONSTRAINT newsrooms_pending_website_https
    CHECK (pending_website IS NULL OR pending_website ~* '^https://[^\s/]+[^\s]*$');

-- "https://www.example.org/path" -> "example.org"
CREATE OR REPLACE FUNCTION public.website_domain(url text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT nullif(regexp_replace(lower(substring(coalesce(url, '') FROM '^[a-zA-Z]+://([^/:?#]+)')), '^www\.', ''), '');
$$;

-- Log of completed moves, for the admin page.
CREATE TABLE IF NOT EXISTS public.newsroom_domain_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms (id) ON DELETE CASCADE,
  old_website text,
  new_website text NOT NULL,
  changed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS newsroom_domain_changes_newsroom_id_idx ON public.newsroom_domain_changes (newsroom_id);
CREATE INDEX IF NOT EXISTS newsroom_domain_changes_changed_by_idx ON public.newsroom_domain_changes (changed_by);

ALTER TABLE public.newsroom_domain_changes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read domain changes" ON public.newsroom_domain_changes;
CREATE POLICY "Admins read domain changes" ON public.newsroom_domain_changes
  FOR SELECT TO authenticated USING (has_role((select auth.uid()), 'admin'::app_role));
DROP POLICY IF EXISTS "Admins mark domain changes reviewed" ON public.newsroom_domain_changes;
CREATE POLICY "Admins mark domain changes reviewed" ON public.newsroom_domain_changes
  FOR UPDATE TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role))
  WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
GRANT SELECT ON public.newsroom_domain_changes TO authenticated;
GRANT UPDATE (reviewed) ON public.newsroom_domain_changes TO authenticated;

-- Owner asks for a move (or replaces a pending one).
CREATE OR REPLACE FUNCTION public.request_newsroom_move(_newsroom_id uuid, _new_website text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller uuid := auth.uid();
  url text := btrim(_new_website);
  new_domain text;
  current_domain text;
BEGIN
  IF caller IS NULL OR NOT public.is_newsroom_owner(caller, _newsroom_id) THEN
    RAISE EXCEPTION 'Only the newsroom''s owner can move it';
  END IF;
  IF url !~* '^https?://' THEN
    url := 'https://' || url;
  END IF;
  url := regexp_replace(url, '^http://', 'https://', 'i');
  new_domain := public.website_domain(url);
  IF new_domain IS NULL OR new_domain !~ '^[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RAISE EXCEPTION 'Please enter a valid website address, e.g. https://example.org';
  END IF;
  SELECT public.website_domain(website) INTO current_domain FROM public.newsrooms WHERE id = _newsroom_id;
  IF new_domain = current_domain THEN
    RAISE EXCEPTION 'That is already your newsroom''s website';
  END IF;

  UPDATE public.newsrooms
     SET pending_website = url, pending_website_requested_at = now()
   WHERE id = _newsroom_id;
  RETURN new_domain;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_newsroom_move(_newsroom_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_newsroom_owner(auth.uid(), _newsroom_id) THEN
    RAISE EXCEPTION 'Only the newsroom''s owner can do this';
  END IF;
  UPDATE public.newsrooms SET pending_website = NULL, pending_website_requested_at = NULL WHERE id = _newsroom_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.request_newsroom_move(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_newsroom_move(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_newsroom_move(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_newsroom_move(uuid) TO authenticated;

-- Runs when a confirmed email change lands on auth.users.
CREATE OR REPLACE FUNCTION public.apply_newsroom_move_on_email_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  email_domain text := split_part(lower(coalesce(NEW.email, '')), '@', 2);
  nr record;
BEGIN
  IF NEW.email IS NOT DISTINCT FROM OLD.email OR email_domain = '' THEN
    RETURN NEW;
  END IF;

  FOR nr IN
    SELECT n.id, n.website, n.pending_website
      FROM public.newsrooms n
      JOIN public.newsroom_members m ON m.newsroom_id = n.id AND m.is_owner AND m.user_id = NEW.id
     WHERE n.pending_website IS NOT NULL
  LOOP
    IF email_domain = public.website_domain(nr.pending_website)
       OR email_domain LIKE '%.' || public.website_domain(nr.pending_website) THEN
      UPDATE public.newsrooms
         SET website = nr.pending_website, pending_website = NULL, pending_website_requested_at = NULL
       WHERE id = nr.id;

      INSERT INTO public.newsroom_domain_changes (newsroom_id, old_website, new_website, changed_by)
      VALUES (nr.id, nr.website, nr.pending_website, NEW.id);

      -- Bell notification for every admin.
      INSERT INTO public.notifications (user_id, newsroom_id, kind, story_count)
      SELECT r.user_id, nr.id, 'domain_change', 0 FROM public.user_roles r WHERE r.role = 'admin';
    END IF;
  END LOOP;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block a sign-in or email change because of this.
  RAISE WARNING 'apply_newsroom_move_on_email_change failed: %', SQLERRM;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_newsroom_move_on_email_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS apply_newsroom_move_on_email_change ON auth.users;
CREATE TRIGGER apply_newsroom_move_on_email_change AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.apply_newsroom_move_on_email_change();
