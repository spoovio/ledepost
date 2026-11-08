-- Security hardening (November 2026 audit). Safe to run more than once.
--
-- 1. Links on stories and newsroom updates must be http(s) web addresses.
-- 2. The automatic admin grant only applies to a confirmed email address.
-- 3. The scheduled jobs read their password from Supabase Vault instead of
--    having it written into the job.
-- 4. Daily limits for the translate function (counted per visitor and overall).
-- 5. Feedback notification emails are sent once per feedback message.

-- ---------- 1. Safe links ----------

CREATE OR REPLACE FUNCTION public.is_web_url(_url text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT _url ~* '^https?://[^\s/?#]+\.[^\s/?#]+([/?#]\S*)?$';
$$;

CREATE OR REPLACE FUNCTION public.enforce_safe_story_links()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.url IS NOT NULL AND NOT public.is_web_url(NEW.url) THEN
    RAISE EXCEPTION 'The story link must start with https:// or http://';
  END IF;
  -- A bad image address is dropped rather than refused, so one odd image
  -- never stops the scraper from saving a story.
  IF NEW.featured_image IS NOT NULL AND NOT public.is_web_url(NEW.featured_image) THEN
    NEW.featured_image := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_safe_story_links() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_safe_story_links ON public.stories;
CREATE TRIGGER enforce_safe_story_links
  BEFORE INSERT OR UPDATE OF url, featured_image ON public.stories
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_story_links();

CREATE OR REPLACE FUNCTION public.enforce_safe_update_link()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.link_url IS NOT NULL AND btrim(NEW.link_url) = '' THEN
    NEW.link_url := NULL;
  END IF;
  IF NEW.link_url IS NOT NULL AND NOT public.is_web_url(NEW.link_url) THEN
    RAISE EXCEPTION 'The link must start with https:// or http://';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_safe_update_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_safe_update_link ON public.newsroom_updates;
CREATE TRIGGER enforce_safe_update_link
  BEFORE INSERT OR UPDATE OF link_url ON public.newsroom_updates
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_update_link();

-- ---------- 2. Admin grant needs a confirmed email ----------

CREATE OR REPLACE FUNCTION public.auto_grant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM auth.users u
     WHERE u.id = NEW.user_id
       AND lower(u.email) = 'admin@spoovio.com'
       AND u.email_confirmed_at IS NOT NULL
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.user_id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.auto_grant_admin() FROM PUBLIC, anon, authenticated;

-- ---------- 3. Scheduled-job password in Vault ----------

-- Copy the password the jobs use today into Vault (only the first time).
DO $$
DECLARE
  tok text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'cron_auth_token') THEN
    SELECT substring(command FROM 'x-cron-auth"\s*:\s*"([A-Za-z0-9_-]+)"')
      INTO tok
      FROM cron.job
     WHERE jobname = 'scrape-newsrooms-every-6h';
    IF tok IS NULL THEN
      RAISE EXCEPTION 'Could not find the current job password. Nothing was changed.';
    END IF;
    PERFORM vault.create_secret(tok, 'cron_auth_token', 'Password the scheduled jobs send to edge functions (x-cron-auth)');
  END IF;
END $$;

-- Calls an edge function with the password from Vault.
CREATE OR REPLACE FUNCTION public.call_cron_function(_name text, _timeout_ms integer DEFAULT 5000)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tok text;
BEGIN
  SELECT decrypted_secret INTO tok FROM vault.decrypted_secrets WHERE name = 'cron_auth_token';
  IF tok IS NULL THEN
    RAISE EXCEPTION 'cron_auth_token is missing from Vault';
  END IF;
  RETURN net.http_post(
    url := 'https://rnjnkhsngbsniankdilc.supabase.co/functions/v1/' || _name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-auth', tok),
    body := '{}'::jsonb,
    timeout_milliseconds := _timeout_ms
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.call_cron_function(text, integer) FROM PUBLIC, anon, authenticated;

-- Same names and schedules as before; cron.schedule replaces a job with the same name.
SELECT cron.schedule('scrape-newsrooms-every-6h', '0 */6 * * *',
  $$ SELECT public.call_cron_function('scrape-newsrooms', 300000); $$);
SELECT cron.schedule('prune-dead-stories-hourly', '0 * * * *',
  $$ SELECT public.call_cron_function('prune-dead-stories'); $$);

-- ---------- 4. Translate limits ----------

-- One row per visitor (a hash of their IP address, never the address itself)
-- per day, plus one '__all__' row per day. Kept for 2 days.
CREATE TABLE IF NOT EXISTS public.translate_usage (
  bucket text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  chars integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, day)
);
ALTER TABLE public.translate_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.translate_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.translate_usage TO service_role;

-- Adds _chars to today's count for _bucket if that keeps it within _limit.
-- Returns true when allowed.
CREATE OR REPLACE FUNCTION public.translate_usage_take(_bucket text, _chars integer, _limit integer)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  ok boolean;
BEGIN
  IF _chars <= 0 THEN RETURN true; END IF;
  INSERT INTO public.translate_usage AS u (bucket, day, chars)
  VALUES (_bucket, current_date, _chars)
  ON CONFLICT (bucket, day) DO UPDATE
    SET chars = u.chars + EXCLUDED.chars
    WHERE u.chars + EXCLUDED.chars <= _limit
  RETURNING true INTO ok;
  IF ok AND _chars > _limit THEN
    -- A brand-new row larger than the limit: undo it.
    DELETE FROM public.translate_usage WHERE bucket = _bucket AND day = current_date AND chars = _chars;
    RETURN false;
  END IF;
  DELETE FROM public.translate_usage WHERE day < current_date - 1;
  RETURN coalesce(ok, false);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.translate_usage_take(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.translate_usage_take(text, integer, integer) TO service_role;

-- ---------- 5. Feedback emails ----------

ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS notified_at timestamptz;

-- ---------- 6. Newsroom suggestions: website must be a web address ----------
-- (Added after the first run; also shipped as security-hardening-2.sql.)

CREATE OR REPLACE FUNCTION public.enforce_safe_submission_website()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.website := btrim(coalesce(NEW.website, ''));
  IF NEW.website <> '' AND NEW.website !~* '^[a-z][a-z0-9+.-]*:' THEN
    NEW.website := 'https://' || NEW.website;
  END IF;
  IF NEW.website = '' OR NOT public.is_web_url(NEW.website) THEN
    RAISE EXCEPTION 'Please enter the newsroom''s website, e.g. https://example.org';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_safe_submission_website() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_safe_submission_website ON public.newsroom_submissions;
CREATE TRIGGER enforce_safe_submission_website
  BEFORE INSERT OR UPDATE OF website ON public.newsroom_submissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safe_submission_website();
