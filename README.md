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

Database changes live in `supabase/migrations`, edge functions in `supabase/functions`.

**Deploying functions:** on Codeberg go to Actions → "Deploy Supabase functions" → Run workflow, and list the functions to deploy. It needs the repo secret `SUPABASE_ACCESS_TOKEN` (a personal access token from supabase.com/dashboard/account/tokens).

### Email (Brevo)

- `auth-email-hook` — Supabase Auth "Send Email" hook: sign-up, password reset, magic link, invite, email change, re-authentication.
- `send-transactional-email` — app emails such as the feedback notification (templates in `_shared/transactional-email-templates`).
- `handle-email-unsubscribe` — unsubscribe links.

Edge Function secrets (Supabase → Edge Functions → Secrets): `BREVO_API_KEY`, `SEND_EMAIL_HOOK_SECRET`. Emails are sent from `noreply@ledepost.com`, which must be an authenticated domain in Brevo.

### Hosting notes

ledepost.com points at Codeberg Pages with A `217.197.84.141` and AAAA `2a0a:4580:103f:c0de::2` (set at Papaki). Codeberg may change these addresses — watch their announcements.

## Licence

Copyright © 2026 Ledepost. Licensed under the GNU Affero General Public License v3.0 — see `LICENSE`. The Ledepost name and logo are not covered by this licence.
