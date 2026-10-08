ALTER TABLE public.newsrooms ADD COLUMN IF NOT EXISTS is_paywalled boolean NOT NULL DEFAULT false;
UPDATE public.newsrooms SET is_paywalled = true WHERE slug IN ('climate-change-news', 'ftm');