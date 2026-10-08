# Ledepost

Investigative journalism from independent newsrooms, in one feed — https://ledepost.com

## Stack

- **Frontend:** React + Vite + Tailwind (static site, hosted on Codeberg Pages)
- **Backend:** Supabase (database, auth, edge functions in `supabase/functions`, scheduled jobs)

## Run locally

```sh
npm install
npm run dev        # http://localhost:8080
```

The Supabase URL and public (anon) key are read from `.env`. They are safe to commit — access is controlled by row-level security in the database.

## Deploy

Every push to `main` builds the site and publishes `dist/` to Codeberg Pages via `.forgejo/workflows/deploy.yml`.

`public/_redirects` sends every path to `index.html`, so links like `/newsroom/123` or `/reset-password` load directly.

## Backend

Database changes live in `supabase/migrations`, edge functions in `supabase/functions`. Deploy them with the Supabase CLI:

```sh
supabase link --project-ref rnjnkhsngbsniankdilc
supabase db push
supabase functions deploy <name>
```

## Licence

Copyright © 2026 Ledepost. Licensed under the GNU Affero General Public License v3.0 — see `LICENSE`. The Ledepost name and logo are not covered by this licence.
