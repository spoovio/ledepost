INSERT INTO public.newsrooms (slug, name, website, feed_url, location, description)
VALUES
  ('ftm', 'Follow the Money', 'https://www.ftm.eu', 'https://www.ftm.eu/rss', 'Netherlands', 'Investigative platform unravelling power and money.'),
  ('omniatv', 'OmniaTV', 'https://omniatv.com', 'https://omniatv.com/feed/', 'Greece', 'Independent Greek video journalism platform.')
ON CONFLICT (slug) DO NOTHING;