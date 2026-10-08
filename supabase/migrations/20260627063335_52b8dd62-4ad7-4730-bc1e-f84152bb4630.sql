
CREATE TYPE public.story_category AS ENUM ('environment','health','justice','migration','politics','technology');

ALTER TABLE public.stories ADD COLUMN category public.story_category NULL;
CREATE INDEX IF NOT EXISTS stories_category_idx ON public.stories(category) WHERE category IS NOT NULL;

-- Initial backfill using simple keyword scan on title+summary (lowercased).
UPDATE public.stories SET category = sub.cat FROM (
  SELECT id,
    (CASE
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(climate|carbon|emission|pollut|biodivers|wildlife|deforest|fossil fuel|renewable|clima|environnement|écolog|medio ambiente|milieu|natuur|životní prostředí|περιβάλλον)' THEN 'environment'::public.story_category
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(migrant|migration|refugee|asylum|border|réfugié|migrant|frontex|asile|migrante|frontera|μετανάστ|πρόσφυγ|uprchlík)' THEN 'migration'::public.story_category
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(\\bai\\b|artificial intelligence|algorithm|software|cyber|hacker|tech |technolog|data |startup|τεχνολογ|technologie|tecnología|tecnologia)' THEN 'technology'::public.story_category
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(health|hospital|doctor|patient|disease|vaccine|covid|santé|salud|saúde|gezondheid|zdraví|υγεία|medic)' THEN 'health'::public.story_category
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(court|judge|trial|prosecut|lawsuit|crimin|justice|tribunal|justicia|giustizia|spravedl|δικαιοσύνη|δικαστ)' THEN 'justice'::public.story_category
      WHEN lower(coalesce(title,'') || ' ' || coalesce(summary,'')) ~ '(government|minister|parliament|election|president|policy|politic|gobierno|gouvernement|governo|regering|vláda|κυβέρνηση|πολιτικ)' THEN 'politics'::public.story_category
      ELSE NULL
    END) AS cat
  FROM public.stories
) sub
WHERE public.stories.id = sub.id AND sub.cat IS NOT NULL;
