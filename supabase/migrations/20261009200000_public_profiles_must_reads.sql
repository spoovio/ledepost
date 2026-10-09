-- Public reader profiles and Must-Read lists.
--
-- public_profiles is kept apart from profiles (which holds the email) so that
-- nothing private can leak through the public page. Profiles are private until
-- the reader switches is_public on.
--
-- must_reads keeps a copy of each story (title, link, image, newsroom), because
-- stories are deleted after 3 months while a Must-Read list is meant to last.

CREATE TABLE IF NOT EXISTS public.public_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username text NOT NULL,
  display_name text NOT NULL,
  bio text,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT public_profiles_username_format CHECK (username ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  CONSTRAINT public_profiles_display_name_len CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 60),
  CONSTRAINT public_profiles_bio_len CHECK (bio IS NULL OR char_length(bio) <= 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS public_profiles_username_key ON public.public_profiles (username);

ALTER TABLE public.public_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are visible to everyone" ON public.public_profiles;
CREATE POLICY "Public profiles are visible to everyone" ON public.public_profiles
  FOR SELECT USING (is_public OR auth.uid() = user_id);
DROP POLICY IF EXISTS "Users create their own public profile" ON public.public_profiles;
CREATE POLICY "Users create their own public profile" ON public.public_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update their own public profile" ON public.public_profiles;
CREATE POLICY "Users update their own public profile" ON public.public_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete their own public profile" ON public.public_profiles;
CREATE POLICY "Users delete their own public profile" ON public.public_profiles
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_public_profiles_updated_at ON public.public_profiles;
CREATE TRIGGER update_public_profiles_updated_at BEFORE UPDATE ON public.public_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


CREATE TABLE IF NOT EXISTS public.must_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  story_slug text NOT NULL,
  -- Copy of the story, filled in by the database (see trigger below).
  title text NOT NULL,
  url text NOT NULL,
  image_url text,
  summary text,
  published_at timestamptz,
  newsroom_slug text,
  newsroom_name text,
  note text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT must_reads_note_len CHECK (note IS NULL OR char_length(note) <= 280),
  CONSTRAINT must_reads_unique_story UNIQUE (user_id, story_slug)
);
CREATE INDEX IF NOT EXISTS must_reads_user_position_idx ON public.must_reads (user_id, position);

ALTER TABLE public.must_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Must-reads are visible on public profiles" ON public.must_reads;
CREATE POLICY "Must-reads are visible on public profiles" ON public.must_reads
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.public_profiles p WHERE p.user_id = must_reads.user_id AND p.is_public)
  );
DROP POLICY IF EXISTS "Users add their own must-reads" ON public.must_reads;
CREATE POLICY "Users add their own must-reads" ON public.must_reads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users edit their own must-reads" ON public.must_reads;
CREATE POLICY "Users edit their own must-reads" ON public.must_reads
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users remove their own must-reads" ON public.must_reads;
CREATE POLICY "Users remove their own must-reads" ON public.must_reads
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Readers may only change their note and the order; the story copy is fixed.
REVOKE UPDATE ON public.must_reads FROM anon, authenticated;
GRANT UPDATE (note, position) ON public.must_reads TO authenticated;

-- Fill in the story copy from the stories table, so readers can't invent
-- titles or links, and cap each list at 50 stories.
CREATE OR REPLACE FUNCTION public.must_reads_fill_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s record;
BEGIN
  SELECT st.title, st.url, st.featured_image, st.summary, st.published_at, n.slug AS nslug, n.name AS nname
    INTO s
    FROM public.stories st
    JOIN public.newsrooms n ON n.id = st.newsroom_id
   WHERE st.slug = NEW.story_slug AND NOT st.is_hidden;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;
  IF (SELECT count(*) FROM public.must_reads WHERE user_id = NEW.user_id) >= 50 THEN
    RAISE EXCEPTION 'Your Must-Read list can hold up to 50 stories';
  END IF;
  NEW.title := s.title;
  NEW.url := s.url;
  NEW.image_url := s.featured_image;
  NEW.summary := left(s.summary, 600);
  NEW.published_at := s.published_at;
  NEW.newsroom_slug := s.nslug;
  NEW.newsroom_name := s.nname;
  NEW.position := COALESCE((SELECT max(position) + 1 FROM public.must_reads WHERE user_id = NEW.user_id), 0);
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.must_reads_fill_snapshot() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS must_reads_fill_snapshot ON public.must_reads;
CREATE TRIGGER must_reads_fill_snapshot BEFORE INSERT ON public.must_reads
  FOR EACH ROW EXECUTE FUNCTION public.must_reads_fill_snapshot();

-- Suggest a private public profile for existing readers: use the name they
-- entered if it's a real name (not their email prefix); otherwise "Ledepost reader".
-- Everyone starts private (is_public = false).
INSERT INTO public.public_profiles (user_id, username, display_name)
SELECT user_id,
       CASE WHEN real_name AND slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' THEN slug
            ELSE 'reader-' || substr(md5(user_id::text), 1, 6) END,
       CASE WHEN real_name THEN left(trim(full_name), 60) ELSE 'Ledepost reader' END
FROM (
  SELECT p.user_id, p.full_name,
         rtrim(left(trim(both '-' from lower(regexp_replace(coalesce(p.full_name, ''), '[^a-zA-Z0-9]+', '-', 'g'))), 30), '-') AS slug,
         (p.full_name IS NOT NULL AND trim(p.full_name) <> ''
          AND lower(trim(p.full_name)) <> lower(split_part(coalesce(p.email, ''), '@', 1))
          AND position('@' in p.full_name) = 0) AS real_name
  FROM public.profiles p
  WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id)
) s
ON CONFLICT DO NOTHING;
