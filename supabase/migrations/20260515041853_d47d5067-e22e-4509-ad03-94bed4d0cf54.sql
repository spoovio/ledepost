create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'cleanup-old-stories-daily',
  '0 3 * * *',
  $$
  select net.http_post(
    url:='https://rnjnkhsngbsniankdilc.supabase.co/functions/v1/cleanup-old-stories',
    headers:='{"Content-Type": "application/json", "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJuam5raHNuZ2JzbmlhbmtkaWxjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1OTY2MTAsImV4cCI6MjA5NDE3MjYxMH0.SXwyZiALzEOsSbbG5ec9NMje5F-AvwfineH9elBdaNQ"}'::jsonb,
    body:='{}'::jsonb
  );
  $$
);