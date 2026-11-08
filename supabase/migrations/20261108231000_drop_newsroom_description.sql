-- The newsroom description isn't shown anywhere any more. Run this only after
-- the site version without it is live (it stopped reading the column).
ALTER TABLE public.newsrooms DROP COLUMN IF EXISTS description;
