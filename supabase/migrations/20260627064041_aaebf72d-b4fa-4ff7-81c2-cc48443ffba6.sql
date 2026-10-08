
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS categories public.story_category[] NOT NULL DEFAULT '{}';

UPDATE public.stories
  SET categories = ARRAY[category]::public.story_category[]
  WHERE category IS NOT NULL AND (categories IS NULL OR array_length(categories,1) IS NULL);

CREATE INDEX IF NOT EXISTS stories_categories_gin_idx ON public.stories USING GIN (categories);
