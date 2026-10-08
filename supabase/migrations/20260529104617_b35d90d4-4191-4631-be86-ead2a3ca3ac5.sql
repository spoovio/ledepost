-- Enable pg_cron for scheduled cleanup
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Function to delete stories older than 3 months
CREATE OR REPLACE FUNCTION public.delete_old_stories()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.stories WHERE published_at < now() - interval '3 months';
$$;

-- Unschedule any prior job with the same name (safe if not exists)
DO $$
BEGIN
  PERFORM cron.unschedule('delete-old-stories-daily');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Schedule daily at 03:00 UTC
SELECT cron.schedule(
  'delete-old-stories-daily',
  '0 3 * * *',
  $$ SELECT public.delete_old_stories(); $$
);

-- Also run once immediately to clear existing old rows
SELECT public.delete_old_stories();