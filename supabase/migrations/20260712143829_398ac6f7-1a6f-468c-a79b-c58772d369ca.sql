
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'story';

CREATE OR REPLACE FUNCTION public.notify_followers_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _slug text;
BEGIN
  IF NEW.is_hidden THEN
    RETURN NEW;
  END IF;
  SELECT slug INTO _slug FROM public.newsrooms WHERE id = NEW.newsroom_id;
  IF _slug IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (user_id, newsroom_id, story_count, last_story_id, kind)
  SELECT uf.user_id, NEW.newsroom_id, 1, NEW.id, 'update'
  FROM public.user_follows uf
  WHERE uf.newsroom_slug = _slug
  ON CONFLICT (user_id, newsroom_id, last_story_id) DO NOTHING;
  RETURN NEW;
END;
$function$;
