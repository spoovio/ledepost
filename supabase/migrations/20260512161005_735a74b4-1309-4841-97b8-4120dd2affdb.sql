
DELETE FROM public.stories
WHERE newsroom_id IN (SELECT id FROM public.newsrooms WHERE slug IN ('bellingcat','icij','propublica','correctiv','theintercept','occrp'));

DELETE FROM public.newsrooms
WHERE slug IN ('bellingcat','icij','propublica','correctiv','theintercept','occrp');
