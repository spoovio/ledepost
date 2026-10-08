
ALTER TABLE public.user_follows DROP COLUMN newsroom_id;
ALTER TABLE public.user_follows ADD COLUMN newsroom_slug text NOT NULL;
ALTER TABLE public.user_follows ADD CONSTRAINT user_follows_unique UNIQUE (user_id, newsroom_slug);
CREATE INDEX idx_user_follows_slug ON public.user_follows(newsroom_slug);

ALTER TABLE public.user_bookmarks DROP COLUMN story_id;
ALTER TABLE public.user_bookmarks ADD COLUMN story_slug text NOT NULL;
ALTER TABLE public.user_bookmarks ADD CONSTRAINT user_bookmarks_unique UNIQUE (user_id, story_slug);
CREATE INDEX idx_user_bookmarks_slug ON public.user_bookmarks(story_slug);
