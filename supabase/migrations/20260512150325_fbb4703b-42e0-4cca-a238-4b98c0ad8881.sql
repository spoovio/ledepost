
-- Newsrooms
CREATE TABLE public.newsrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  logo_url text,
  location text,
  description text,
  website text,
  support_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.newsrooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Newsrooms are viewable by everyone" ON public.newsrooms FOR SELECT USING (true);
CREATE TRIGGER update_newsrooms_updated_at BEFORE UPDATE ON public.newsrooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Stories
CREATE TABLE public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text,
  featured_image text,
  url text,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stories_newsroom_id ON public.stories(newsroom_id);
CREATE INDEX idx_stories_published_at ON public.stories(published_at DESC);
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Stories are viewable by everyone" ON public.stories FOR SELECT USING (true);
CREATE TRIGGER update_stories_updated_at BEFORE UPDATE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- User follows
CREATE TABLE public.user_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  newsroom_id uuid NOT NULL REFERENCES public.newsrooms(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, newsroom_id)
);
CREATE INDEX idx_user_follows_user_id ON public.user_follows(user_id);
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own follows" ON public.user_follows FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own follows" ON public.user_follows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own follows" ON public.user_follows FOR DELETE USING (auth.uid() = user_id);

-- User bookmarks
CREATE TABLE public.user_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, story_id)
);
CREATE INDEX idx_user_bookmarks_user_id ON public.user_bookmarks(user_id);
ALTER TABLE public.user_bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own bookmarks" ON public.user_bookmarks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own bookmarks" ON public.user_bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own bookmarks" ON public.user_bookmarks FOR DELETE USING (auth.uid() = user_id);
