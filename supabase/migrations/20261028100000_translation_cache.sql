-- Shared translation cache.
-- Each story title or lede is translated once per language and then served
-- to every reader from here, so the translation provider (DeepL, with
-- LibreTranslate as backup) is only called for text nobody has translated yet.
-- Only the `translate` edge function reads and writes this table, using the
-- service role. RLS is on with no policies, so the public API can't touch it.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.translations (
  source_hash text NOT NULL,            -- SHA-256 of the original text
  target text NOT NULL,                 -- app language code, e.g. 'el'
  translated_text text NOT NULL,
  source_lang text NOT NULL DEFAULT '', -- detected language of the original
  provider text NOT NULL,               -- 'deepl' or 'libretranslate'
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source_hash, target)
);

CREATE INDEX IF NOT EXISTS translations_created_at_idx ON public.translations (created_at);

ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.translations FROM anon, authenticated;
GRANT ALL ON public.translations TO service_role;

-- Stories are deleted after 3 months, so their translations can go too.
CREATE OR REPLACE FUNCTION public.delete_old_translations()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.translations WHERE created_at < now() - interval '3 months';
$$;
REVOKE EXECUTE ON FUNCTION public.delete_old_translations() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  PERFORM cron.unschedule('delete-old-translations-daily');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'delete-old-translations-daily',
  '15 3 * * *',
  $$ SELECT public.delete_old_translations(); $$
);
