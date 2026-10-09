-- Profile links that newsroom owners can manage from their dashboard:
-- a newsletter sign-up link, a support link (support_url already exists),
-- and social media profiles.
ALTER TABLE public.newsrooms
  ADD COLUMN IF NOT EXISTS newsletter_url text,
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Only plain https links, so nothing like javascript: can end up in a button.
ALTER TABLE public.newsrooms
  DROP CONSTRAINT IF EXISTS newsrooms_newsletter_url_https,
  ADD CONSTRAINT newsrooms_newsletter_url_https
    CHECK (newsletter_url IS NULL OR newsletter_url ~* '^https://[^\s]+$'),
  DROP CONSTRAINT IF EXISTS newsrooms_support_url_https,
  ADD CONSTRAINT newsrooms_support_url_https
    CHECK (support_url IS NULL OR support_url ~* '^https://[^\s]+$');

CREATE OR REPLACE FUNCTION public.valid_social_links(links jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT jsonb_typeof(links) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(links) AS e(k, v)
      WHERE k NOT IN ('instagram','facebook','x','bluesky','tiktok','youtube','linkedin','spotify','apple_podcasts')
         OR jsonb_typeof(v) <> 'string'
         OR NOT (v #>> '{}') ~* '^https://[^\s]+$'
    );
$$;

ALTER TABLE public.newsrooms
  DROP CONSTRAINT IF EXISTS newsrooms_social_links_valid,
  ADD CONSTRAINT newsrooms_social_links_valid CHECK (public.valid_social_links(social_links));
