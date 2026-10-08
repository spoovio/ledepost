DELETE FROM public.stories WHERE newsroom_id IN (SELECT id FROM public.newsrooms WHERE slug='climate-change-news');
DELETE FROM public.newsrooms WHERE slug='climate-change-news';