
CREATE OR REPLACE FUNCTION public.notify_followers_manual_story()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _slug text;
BEGIN
  IF NEW.source IS DISTINCT FROM 'manual' THEN
    RETURN NEW;
  END IF;
  SELECT slug INTO _slug FROM public.newsrooms WHERE id = NEW.newsroom_id;
  IF _slug IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (user_id, newsroom_id, story_count, last_story_id)
  SELECT uf.user_id, NEW.newsroom_id, 1, NEW.id
  FROM public.user_follows uf
  WHERE uf.newsroom_slug = _slug
  ON CONFLICT (user_id, newsroom_id, last_story_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_manual_story ON public.stories;
CREATE TRIGGER trg_notify_manual_story
AFTER INSERT ON public.stories
FOR EACH ROW
EXECUTE FUNCTION public.notify_followers_manual_story();

CREATE OR REPLACE FUNCTION public.notify_followers_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  INSERT INTO public.notifications (user_id, newsroom_id, story_count, last_story_id)
  SELECT uf.user_id, NEW.newsroom_id, 1, NEW.id
  FROM public.user_follows uf
  WHERE uf.newsroom_slug = _slug
  ON CONFLICT (user_id, newsroom_id, last_story_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_update ON public.newsroom_updates;
CREATE TRIGGER trg_notify_update
AFTER INSERT ON public.newsroom_updates
FOR EACH ROW
EXECUTE FUNCTION public.notify_followers_update();
