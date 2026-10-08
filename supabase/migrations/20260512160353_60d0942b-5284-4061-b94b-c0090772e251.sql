
DROP INDEX IF EXISTS public.stories_newsroom_url_unique;
ALTER TABLE public.stories
  ADD CONSTRAINT stories_newsroom_url_unique UNIQUE (newsroom_id, url);
