
ALTER TABLE public.newsrooms
  ADD COLUMN IF NOT EXISTS feed_url text,
  ADD COLUMN IF NOT EXISTS sitemap_url text,
  ADD COLUMN IF NOT EXISTS article_url_pattern text,
  ADD COLUMN IF NOT EXISTS last_scraped_at timestamptz;

-- Null out non-article URLs (homepage URLs from seed data) so unique index can be created
UPDATE public.stories s
SET url = NULL
FROM public.newsrooms n
WHERE s.newsroom_id = n.id AND s.url = n.website;

CREATE UNIQUE INDEX IF NOT EXISTS stories_newsroom_url_unique
  ON public.stories (newsroom_id, url)
  WHERE url IS NOT NULL;

INSERT INTO public.newsrooms (slug, name, website, feed_url, sitemap_url, article_url_pattern, location, description)
VALUES
  ('reporters-united', 'Reporters United', 'https://www.reportersunited.gr', 'https://www.reportersunited.gr/feed/', NULL, NULL, 'Greece', 'Greek investigative journalism collective.'),
  ('solomon', 'Solomon', 'https://wearesolomon.com', 'https://wearesolomon.com/feed/', NULL, NULL, 'Greece', 'Independent media organization covering migration and human rights.'),
  ('lighthouse-reports', 'Lighthouse Reports', 'https://www.lighthousereports.com', NULL, 'https://www.lighthousereports.com/sitemap.xml', '/investigation/', 'Netherlands', 'Non-profit investigative newsroom.'),
  ('investigate-europe', 'Investigate Europe', 'https://www.investigate-europe.eu', 'https://www.investigate-europe.eu/feed', NULL, NULL, 'Europe', 'Pan-European team of investigative journalists.'),
  ('climate-change-news', 'Climate Home News', 'https://www.climatechangenews.com', 'https://www.climatechangenews.com/feed/', NULL, NULL, 'UK', 'Independent climate journalism.')
ON CONFLICT (slug) DO UPDATE SET
  feed_url = EXCLUDED.feed_url,
  sitemap_url = EXCLUDED.sitemap_url,
  article_url_pattern = EXCLUDED.article_url_pattern,
  website = EXCLUDED.website;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
