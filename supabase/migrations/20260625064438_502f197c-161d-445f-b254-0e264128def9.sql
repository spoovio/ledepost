
-- =========================================================================
-- ROLES
-- =========================================================================
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "Admins can manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- =========================================================================
-- PROFILES: account_type
-- =========================================================================
CREATE TYPE public.account_type AS ENUM ('reader', 'newsroom');

ALTER TABLE public.profiles
  ADD COLUMN account_type public.account_type NOT NULL DEFAULT 'reader';

-- =========================================================================
-- NEWSROOMS: content_mode
-- =========================================================================
CREATE TYPE public.content_mode AS ENUM ('auto', 'curated', 'both');

ALTER TABLE public.newsrooms
  ADD COLUMN content_mode public.content_mode NOT NULL DEFAULT 'auto';

-- =========================================================================
-- STORIES: source, added_by, is_hidden, dead-link tracking
-- =========================================================================
CREATE TYPE public.story_source AS ENUM ('auto', 'manual');

ALTER TABLE public.stories
  ADD COLUMN source public.story_source NOT NULL DEFAULT 'auto',
  ADD COLUMN added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN last_checked_at timestamptz,
  ADD COLUMN last_status int,
  ADD COLUMN consecutive_failures int NOT NULL DEFAULT 0,
  ADD COLUMN dead_since timestamptz;

CREATE INDEX IF NOT EXISTS stories_url_idx ON public.stories (url);
CREATE INDEX IF NOT EXISTS stories_last_checked_idx ON public.stories (last_checked_at NULLS FIRST);

-- URL normalizer (lowercase host, strip trailing slash, strip utm_/fbclid/gclid)
CREATE OR REPLACE FUNCTION public.normalize_url(_url text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  u text := trim(_url);
  scheme text;
  rest text;
  host_part text;
  path_part text;
  query_part text;
  q_pos int;
  cleaned_query text;
  parts text[];
  kept text[] := ARRAY[]::text[];
  kv text;
  key text;
BEGIN
  IF u IS NULL OR u = '' THEN RETURN NULL; END IF;
  IF position('://' in u) = 0 THEN
    scheme := 'https';
    rest := u;
  ELSE
    scheme := lower(split_part(u, '://', 1));
    rest := substring(u from position('://' in u) + 3);
  END IF;
  IF position('/' in rest) = 0 THEN
    host_part := rest;
    path_part := '';
  ELSE
    host_part := split_part(rest, '/', 1);
    path_part := substring(rest from position('/' in rest));
  END IF;
  host_part := lower(host_part);
  q_pos := position('?' in path_part);
  IF q_pos > 0 THEN
    query_part := substring(path_part from q_pos + 1);
    path_part := substring(path_part from 1 for q_pos - 1);
    parts := string_to_array(query_part, '&');
    FOREACH kv IN ARRAY parts LOOP
      key := split_part(kv, '=', 1);
      IF key !~* '^(utm_.*|fbclid|gclid)$' THEN
        kept := array_append(kept, kv);
      END IF;
    END LOOP;
    cleaned_query := array_to_string(kept, '&');
  ELSE
    cleaned_query := '';
  END IF;
  IF length(path_part) > 1 AND right(path_part, 1) = '/' THEN
    path_part := left(path_part, length(path_part) - 1);
  END IF;
  RETURN scheme || '://' || host_part || path_part ||
    CASE WHEN cleaned_query <> '' THEN '?' || cleaned_query ELSE '' END;
END;
$$;

-- =========================================================================
-- NEWSROOM MEMBERS
-- =========================================================================
CREATE TABLE public.newsroom_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_owner boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (newsroom_id, user_id)
);

CREATE UNIQUE INDEX newsroom_members_one_owner_idx
  ON public.newsroom_members (newsroom_id)
  WHERE is_owner = true;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsroom_members TO authenticated;
GRANT ALL ON public.newsroom_members TO service_role;

ALTER TABLE public.newsroom_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their own memberships" ON public.newsroom_members
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage memberships" ON public.newsroom_members
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.is_newsroom_owner(_user_id uuid, _newsroom_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.newsroom_members
    WHERE user_id = _user_id AND newsroom_id = _newsroom_id AND is_owner = true
  )
$$;

-- =========================================================================
-- NEWSROOM CLAIMS
-- =========================================================================
CREATE TYPE public.claim_method AS ENUM ('email_domain', 'manual');
CREATE TYPE public.claim_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.newsroom_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  method public.claim_method NOT NULL,
  status public.claim_status NOT NULL DEFAULT 'pending',
  notes text,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.newsroom_claims TO authenticated;
GRANT ALL ON public.newsroom_claims TO service_role;

ALTER TABLE public.newsroom_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view their own claims" ON public.newsroom_claims
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users create their own claims" ON public.newsroom_claims
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins update claims" ON public.newsroom_claims
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_newsroom_claims_updated_at
  BEFORE UPDATE ON public.newsroom_claims
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- NEWSROOM UPDATES (with 300-char body limit via trigger)
-- =========================================================================
CREATE TABLE public.newsroom_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  body text NOT NULL,
  link_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.newsroom_updates TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsroom_updates TO authenticated;
GRANT ALL ON public.newsroom_updates TO service_role;

ALTER TABLE public.newsroom_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Updates are public" ON public.newsroom_updates
  FOR SELECT USING (true);

CREATE POLICY "Owners insert updates" ON public.newsroom_updates
  FOR INSERT TO authenticated
  WITH CHECK (public.is_newsroom_owner(auth.uid(), newsroom_id));

CREATE POLICY "Owners update updates" ON public.newsroom_updates
  FOR UPDATE TO authenticated
  USING (public.is_newsroom_owner(auth.uid(), newsroom_id))
  WITH CHECK (public.is_newsroom_owner(auth.uid(), newsroom_id));

CREATE POLICY "Owners delete updates" ON public.newsroom_updates
  FOR DELETE TO authenticated
  USING (public.is_newsroom_owner(auth.uid(), newsroom_id));

CREATE OR REPLACE FUNCTION public.validate_newsroom_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.body IS NULL OR length(trim(NEW.body)) = 0 THEN
    RAISE EXCEPTION 'Update body cannot be empty';
  END IF;
  IF length(NEW.body) > 300 THEN
    RAISE EXCEPTION 'Update body must be 300 characters or fewer (got %)', length(NEW.body);
  END IF;
  IF NEW.title IS NULL OR length(trim(NEW.title)) = 0 THEN
    RAISE EXCEPTION 'Update title cannot be empty';
  END IF;
  IF length(NEW.title) > 120 THEN
    RAISE EXCEPTION 'Update title must be 120 characters or fewer';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_newsroom_update
  BEFORE INSERT OR UPDATE ON public.newsroom_updates
  FOR EACH ROW EXECUTE FUNCTION public.validate_newsroom_update();

CREATE TRIGGER trg_newsroom_updates_updated_at
  BEFORE UPDATE ON public.newsroom_updates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================================
-- NEWSROOM EDITING POLICIES (owners update their newsroom)
-- =========================================================================
CREATE POLICY "Owners can update their newsroom" ON public.newsrooms
  FOR UPDATE TO authenticated
  USING (public.is_newsroom_owner(auth.uid(), id))
  WITH CHECK (public.is_newsroom_owner(auth.uid(), id));

-- =========================================================================
-- STORIES EDITING POLICIES (owners insert/update stories for their newsroom)
-- =========================================================================
CREATE POLICY "Owners insert stories" ON public.stories
  FOR INSERT TO authenticated
  WITH CHECK (public.is_newsroom_owner(auth.uid(), newsroom_id));

CREATE POLICY "Owners update stories" ON public.stories
  FOR UPDATE TO authenticated
  USING (public.is_newsroom_owner(auth.uid(), newsroom_id))
  WITH CHECK (public.is_newsroom_owner(auth.uid(), newsroom_id));

CREATE POLICY "Owners delete stories" ON public.stories
  FOR DELETE TO authenticated
  USING (public.is_newsroom_owner(auth.uid(), newsroom_id));

-- =========================================================================
-- APP SETTINGS (reader signup cap)
-- =========================================================================
CREATE TABLE public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  reader_signup_limit int NOT NULL DEFAULT 100,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.app_settings TO anon, authenticated;
GRANT ALL ON public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read app settings" ON public.app_settings
  FOR SELECT USING (true);

CREATE POLICY "Admins update app settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.app_settings (id, reader_signup_limit) VALUES (true, 100)
  ON CONFLICT (id) DO NOTHING;

-- =========================================================================
-- SIGNUP WAITLIST
-- =========================================================================
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE public.signup_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext NOT NULL UNIQUE,
  source text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.signup_waitlist TO anon, authenticated;
GRANT SELECT ON public.signup_waitlist TO authenticated;
GRANT ALL ON public.signup_waitlist TO service_role;

ALTER TABLE public.signup_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can join waitlist" ON public.signup_waitlist
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins read waitlist" ON public.signup_waitlist
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- =========================================================================
-- READER SIGNUP CAP
-- =========================================================================
CREATE OR REPLACE FUNCTION public.reader_signup_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _limit int;
  _count int;
BEGIN
  SELECT reader_signup_limit INTO _limit FROM public.app_settings WHERE id = true;
  SELECT count(*) INTO _count FROM public.profiles WHERE account_type = 'reader';
  RETURN jsonb_build_object(
    'count', _count,
    'limit', _limit,
    'full', _count >= _limit
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reader_signup_status() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_reader_signup_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _limit int;
  _count int;
  _account_type text;
BEGIN
  _account_type := coalesce(NEW.raw_user_meta_data->>'account_type', 'reader');
  IF _account_type <> 'reader' THEN
    RETURN NEW;
  END IF;
  SELECT reader_signup_limit INTO _limit FROM public.app_settings WHERE id = true;
  SELECT count(*) INTO _count FROM public.profiles WHERE account_type = 'reader';
  IF _count >= _limit THEN
    RAISE EXCEPTION 'Reader signup limit reached' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_reader_signup_cap
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_reader_signup_cap();

-- Update handle_new_user to also set account_type from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, account_type)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    COALESCE((NEW.raw_user_meta_data->>'account_type')::public.account_type, 'reader')
  );
  RETURN NEW;
END;
$$;
