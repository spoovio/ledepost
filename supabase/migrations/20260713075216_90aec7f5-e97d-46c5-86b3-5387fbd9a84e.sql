
-- Fix 1: Allow users to delete their own notifications so "Clear" persists.
CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

-- Fix 2: Fan out notifications for ALL new stories (not just manual ones).
-- Previously the scrape edge function fanned out notifications after all
-- newsrooms finished; on long runs this could be skipped. A row-level
-- trigger runs in-transaction and is reliable.
CREATE OR REPLACE FUNCTION public.notify_followers_manual_story()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _slug text;
BEGIN
  SELECT slug INTO _slug FROM public.newsrooms WHERE id = NEW.newsroom_id;
  IF _slug IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (user_id, newsroom_id, story_count, last_story_id, kind)
  SELECT uf.user_id, NEW.newsroom_id, 1, NEW.id, 'story'
  FROM public.user_follows uf
  WHERE uf.newsroom_slug = _slug
  ON CONFLICT (user_id, newsroom_id, last_story_id) DO NOTHING;
  RETURN NEW;
END;
$function$;
