
UPDATE public.newsrooms
SET feed_url = NULL,
    sitemap_url = 'https://www.investigate-europe.eu/sitemap-0.xml',
    article_url_pattern = '/posts/'
WHERE slug = 'investigate-europe';
