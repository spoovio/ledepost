SELECT cron.unschedule('scrape-newsrooms-every-6h') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='scrape-newsrooms-every-6h');
SELECT cron.schedule(
  'scrape-newsrooms-every-6h',
  '0 */6 * * *',
  $$
  SELECT net.http_post(
    url:='https://rnjnkhsngbsniankdilc.supabase.co/functions/v1/scrape-newsrooms',
    headers:='{"Content-Type": "application/json", "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJuam5raHNuZ2JzbmlhbmtkaWxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1OTY2MTAsImV4cCI6MjA5NDE3MjYxMH0.SXwyZiALzEOsSbbG5ec9NMje5F-AvwfineH9elBdaNQ"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);