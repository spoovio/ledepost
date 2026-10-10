-- Lets the owner of a claimed newsroom hand it over to a colleague.
-- The new owner must have a confirmed Ledepost account whose email domain
-- matches the newsroom's website (the same rule as claiming), and must not
-- already manage another newsroom.
CREATE OR REPLACE FUNCTION public.transfer_newsroom_ownership(_newsroom_id uuid, _new_owner_email text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  caller uuid := auth.uid();
  email_norm text := lower(btrim(_new_owner_email));
  email_domain text := split_part(lower(btrim(_new_owner_email)), '@', 2);
  site text;
  site_domain text;
  target uuid;
  newsroom_name text;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Please sign in again';
  END IF;
  IF NOT public.is_newsroom_owner(caller, _newsroom_id) THEN
    RAISE EXCEPTION 'Only the current owner can transfer this newsroom';
  END IF;

  SELECT n.website, n.name INTO site, newsroom_name FROM public.newsrooms n WHERE n.id = _newsroom_id;
  site_domain := regexp_replace(lower(substring(coalesce(site, '') FROM '^[a-zA-Z]+://([^/:?#]+)')), '^www\.', '');
  IF coalesce(site_domain, '') = '' THEN
    RAISE EXCEPTION 'This newsroom has no website on file';
  END IF;
  IF email_domain = '' OR NOT (email_domain = site_domain OR email_domain LIKE '%.' || site_domain) THEN
    RAISE EXCEPTION 'The new owner''s email must end in @%', site_domain;
  END IF;

  SELECT u.id INTO target
    FROM auth.users u
   WHERE lower(u.email) = email_norm AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL;
  IF target IS NULL THEN
    RAISE EXCEPTION 'No confirmed Ledepost account uses that email. Ask your colleague to sign up first.';
  END IF;
  IF target = caller THEN
    RAISE EXCEPTION 'That is your own email';
  END IF;
  IF EXISTS (SELECT 1 FROM public.newsroom_members m WHERE m.user_id = target AND m.is_owner) THEN
    RAISE EXCEPTION 'That person already manages a newsroom on Ledepost';
  END IF;

  DELETE FROM public.newsroom_members WHERE newsroom_id = _newsroom_id AND user_id = target;
  UPDATE public.newsroom_members SET user_id = target
   WHERE newsroom_id = _newsroom_id AND user_id = caller AND is_owner;

  UPDATE public.profiles SET account_type = 'newsroom' WHERE user_id = target;
  IF NOT EXISTS (SELECT 1 FROM public.newsroom_members m WHERE m.user_id = caller AND m.is_owner) THEN
    UPDATE public.profiles SET account_type = 'reader' WHERE user_id = caller;
  END IF;

  -- Tell the new owner in the app (the bell). The email is sent by the
  -- transfer-newsroom edge function after this succeeds.
  INSERT INTO public.notifications (user_id, newsroom_id, kind, story_count)
  VALUES (target, _newsroom_id, 'ownership', 0);

  RETURN newsroom_name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.transfer_newsroom_ownership(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_newsroom_ownership(uuid, text) TO authenticated;
