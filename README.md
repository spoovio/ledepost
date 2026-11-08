# Ledepost

Investigative journalism from independent newsrooms, in one feed: https://ledepost.com

Ledepost collects the latest stories published by independent investigative newsrooms and shows them in a single feed. Readers can follow newsrooms, save stories, translate them, and publish a shareable Must-Read list. Newsrooms can claim their page to manage their stories, post updates and add newsletter, support and social links.

## Architecture

```
Browser (React SPA)  ──►  Supabase
  Codeberg Pages            ├─ Postgres + row-level security (all app data)
  ledepost.com              ├─ Auth (accounts, email confirmation)
                            ├─ Edge Functions (Deno): scraping, translation, email
                            └─ pg_cron: scraping, link checks, retention
                                      │
                                      ├──►  Brevo (transactional + auth email)
                                      ├──►  DeepL (translation; LibreTranslate as backup)
                                      └──►  LibreTranslate (public instances)
```

There is no application server. The site is a static build. It talks to Supabase directly with the public (publishable) key, and the database enforces access with row-level security (RLS). Anything needing a secret runs in an Edge Function.

## Stack

| Layer | Technology |
|---|---|
| UI | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), lucide-react, simple-icons |
| Data fetching | `@supabase/supabase-js`, TanStack Query |
| Fonts | Self-hosted from `@fontsource`, trimmed to Latin, extended Latin, Greek and Cyrillic in `src/fonts.css` (no third-party font requests) |
| Backend | Supabase: Postgres, Auth, Edge Functions (Deno), pg_cron, pg_net |
| Email | Brevo transactional API, templates in React Email |
| Translation | DeepL API, with LibreTranslate public instances as backup; results cached in `public.translations` |
| Hosting | Codeberg Pages (git-pages), built by Forgejo Actions |

## Repository layout

```
src/
  pages/            Route components (lazy-loaded except the feed)
  components/       Shared UI; components/ui is shadcn/ui
  hooks/            Data and state hooks (useAuth, useFeedData, useUserData, useMustReads, …)
  lib/              Helpers (translation client, social links, profile rules, retention, locations, search, sharing)
  integrations/supabase/
                    Supabase client and generated database types (types.ts)
public/             Static files copied as-is (icons, manifest, _redirects, sitemap, robots)
supabase/
  migrations/       SQL migrations, applied in filename order
  functions/        Edge Functions (one folder each) and _shared code
  config.toml       Per-function settings (e.g. verify_jwt)
.forgejo/workflows/ CI: site deploy and manual function deploy
```

## Local development

Requirements: Node.js 22 (same as CI) and npm.

```sh
npm ci
npm run dev          # http://localhost:8080
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm test` | Vitest |

### Environment

`.env` (committed) holds the public client settings:

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Project API URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public anon key (safe to expose; access is enforced by RLS) |
| `VITE_SUPABASE_PROJECT_ID` | Project ref |

Never put the service-role key or any other secret in `.env` or in client code.

## Data model (main tables)

| Table | Contents |
|---|---|
| `newsrooms` | Newsroom profile, scraping config (`feed_url`, `sitemap_url`, `article_url_pattern`, `content_mode`), `location` (a country, `Europe` or `International`), `newsletter_url`, `support_url`, `social_links` (jsonb) |
| `stories` | Scraped or manually added stories; unique per `slug` and per `(newsroom_id, url)`. `featured_at` is set when the owner pins the story to the top of the newsroom page |
| `newsroom_members`, `newsroom_claims`, `newsroom_submissions` | Newsroom ownership and the claim/submission workflow |
| `newsroom_updates` | Short posts from newsroom owners to their followers |
| `newsroom_suggestions` | Up to 6 stories by other newsrooms that a newsroom recommends, shown in the Suggestions tab of its page. Stores a snapshot (title, summary, image, date, source name) plus `story_slug` / `source_newsroom_id` when the story or its newsroom is on Ledepost. Kept until the owner removes them (not subject to the 3-month retention) |
| `profiles` | Private account data (name, email, account type) |
| `public_profiles` | Opt-in public reader profile (`username`, `display_name`, `bio`, `is_public`) |
| `must_reads` | A reader's ordered Must-Read list, storing a snapshot of each story |
| `user_follows`, `user_bookmarks` | Follows and saved stories |
| `notifications`, `feedback`, `user_roles` | In-app notifications, reader feedback, admin roles |
| `translations` | Shared translation cache: one row per (SHA-256 of original text, target language). Service role only |
| `translate_usage` | Daily character counters for `translate`, per visitor (SHA-256 of the IP, never the IP) and overall. Kept 2 days. Service role only |

Conventions:

- Every table has RLS enabled. New tables in this project do **not** get API grants automatically, so each migration that creates a table must `GRANT` the needed privileges to `anon`/`authenticated` (see `20261009210000_grant_public_profiles_must_reads.sql`).
- Newsroom owners can only change `content_mode`, `location`, `newsletter_url`, `support_url` and `social_links`. The trigger `guard_newsroom_owner_update` blocks owner changes to any other column, and only accepts a `location` from `public.newsroom_location_options()`. Admins, the SQL editor and service-role functions are not affected.
- **Locations.** The allowed newsroom locations are European countries plus `Europe` (cross-border European newsrooms) and `International`. The list lives in two places that must match: `src/lib/locations.ts` and `public.newsroom_location_options()`. The feed's location filter always offers Europe and International, then the countries that at least one newsroom uses.
- **Feed fairness.** `src/lib/feedOrder.ts` keeps the feed fair to newsrooms that publish less often. "Newest first" stays chronological, but a newsroom can't reappear within `NEWSROOM_GAP` (6) positions of its previous story; a story that would break the rule slides down to the first slot where it fits, and nothing is hidden. The rule switches itself off when the list has `NEWSROOM_GAP` or fewer newsrooms (e.g. one newsroom followed). "Random order" uses `fairShuffle`: an unbiased Fisher-Yates shuffle, then rounds that take one story per newsroom in random order, then the same spacing. Used by both `FeedPage.tsx` (mobile) and `DesktopFeedPage.tsx`.
- **Suggestions.** Owners add suggestions only through the `add-newsroom-suggestion` edge function, which fills in the story's details itself, so suggestions can't carry made-up titles. Owners can only change `position` (column grant) and delete. The trigger `check_newsroom_suggestion` enforces the limit of 6 and http(s) links. A newsroom can't suggest its own stories (checked by website domain). On the newsroom page, a suggestion that is still on Ledepost shows the normal story card (save, Must-Read, share); otherwise a card that opens the publisher's page. Code: `src/hooks/useSuggestions.ts`, `NewsroomPage.tsx`, `NewsroomAdminPage.tsx`.
- **Featured stories.** Owners can feature up to 3 of their stories (`stories.featured_at`); they're shown first on the newsroom page regardless of date. The trigger `limit_featured_stories` enforces the limit and unfeatures a story when it's hidden. Featured stories are still deleted by the 3-month retention job.
- **Website moves.** An owner starts a move with `request_newsroom_move(newsroom_id, url)`, which stores `newsrooms.pending_website`. The Profile page then lets them change their login email to the new domain. When Supabase applies the confirmed email change, the trigger `apply_newsroom_move_on_email_change` on `auth.users` swaps `website` to the pending one. It also logs the move in `newsroom_domain_changes` and sends admins a `domain_change` notification. Admins review moves on the admin page and update `feed_url`/`sitemap_url` if needed. `cancel_newsroom_move` clears a pending move.
- In RLS policies, write `(select auth.uid())` rather than `auth.uid()`, so it's evaluated once per query (Supabase performance advisor).
- **Links.** URL columns that end up in `href`s are checked in the database: newsroom links must be `https://`; `stories.url`, `newsroom_updates.link_url` and `newsroom_submissions.website` must be http(s) web addresses (triggers `enforce_safe_story_links`, `enforce_safe_update_link`, `enforce_safe_submission_website`, using `public.is_web_url()`); a non-web `stories.featured_image` is dropped. In the app, any link from the database goes through `safeUrl()` or `addUtm()` in `src/lib/utils.ts`, which return nothing for `javascript:`, `data:` and other non-web links.
- Edge functions that fetch an owner-supplied address (`add-curated-story`, `prune-dead-stories`) use `_shared/safe-fetch.ts`, which refuses non-web, private and internal addresses and checks every redirect.
- `auto_grant_admin` makes `admin@spoovio.com` an admin when its profile is created, only if that email is confirmed.
- `must_reads` rows are filled from `stories` by a trigger (readers only send `story_slug`), so lists can't contain forged titles or links, and only `note` and `position` are updatable.
- Newsroom ownership can be handed over with `public.transfer_newsroom_ownership(newsroom_id, email)` (SECURITY DEFINER, callable by signed-in users). Only the current owner can call it. The recipient must have a confirmed account whose email domain matches the newsroom's website, and must not already own a newsroom. Each user owns at most one newsroom. The function also adds an `ownership` notification for the new owner. The website calls it through the `transfer-newsroom` edge function, which then emails the new owner. A transfer only changes who manages the newsroom: its stories, updates, links and scraping are untouched.
- Deleting an account relies on `ON DELETE CASCADE` from `auth.users` for personal data. Any new table holding user data should reference `auth.users(id)` with `ON DELETE CASCADE` (or be cleaned up in `delete-account`).
- After changing the schema, regenerate `src/integrations/supabase/types.ts` (Supabase CLI: `supabase gen types typescript --project-id <ref>`).

## Scheduled jobs (pg_cron)

| Job | Schedule (UTC) | Action |
|---|---|---|
| `scrape-newsrooms-every-6h` | `0 */6 * * *` | `public.call_cron_function('scrape-newsrooms', 300000)` fetches new stories |
| `prune-dead-stories-hourly` | `0 * * * *` | `public.call_cron_function('prune-dead-stories')` re-checks story links |
| `delete-old-stories-daily` | `0 3 * * *` | `public.delete_old_stories()` deletes stories published more than 3 months ago |
| `delete-old-translations-daily` | `15 3 * * *` | `public.delete_old_translations()` deletes cached translations older than 3 months |

The 3-month retention is mirrored in the UI by `src/lib/retention.ts`; keep the two in sync.

`public.call_cron_function(name, timeout_ms)` calls an edge function with the header `x-cron-auth`, read from the Vault secret `cron_auth_token`. That value must equal the edge function secret `CRON_AUTH_TOKEN`. To change the password, update both: `select vault.update_secret((select id from vault.secrets where name = 'cron_auth_token'), '<new value>');` and the edge function secret. Never write the password into a job or a migration.

## Edge Functions

| Function | JWT | Purpose |
|---|---|---|
| `scrape-newsrooms` | off (cron) | Fetches RSS feeds or sitemaps, upserts into `stories`. First scrape of a newsroom goes back 90 days. |
| `prune-dead-stories` | off (cron) | Checks story URLs and hides stories whose links have been dead for over 48 h |
| `add-curated-story` | off (checks the user) | Lets a newsroom owner add a story by URL (public http(s) pages only) |
| `add-newsroom-suggestion` | off (checks the user) | Adds a story by another newsroom to the owner's Suggestions (max 6). Copies it from `stories` when Ledepost has it, otherwise reads the page's OpenGraph tags (`_shared/page-meta.ts`) |
| `confirm-newsroom-claim` | off (checks the user) | Approves a claim when the user's confirmed email domain matches the newsroom's website |
| `transfer-newsroom` | default | Calls `transfer_newsroom_ownership` with the caller's credentials, then emails the new owner via Brevo |
| `delete-account` | default | Deletes the caller's account: clears non-cascading references (`newsroom_claims.reviewed_by`, `notifications`, feedback email, waitlist) and then calls `auth.admin.deleteUser`. Owned newsrooms become unclaimed. |
| `translate` | off | Translates up to 10 texts per call: shared cache in `public.translations` first, then DeepL (`DEEPL_API_KEY`), then LibreTranslate public instances (`LIBRETRANSLATE_URL` / `LIBRETRANSLATE_API_KEY` optional). The client in `src/lib/translate.ts` groups calls made within 25 ms into one request. Daily limits on new (uncached) text, counted in `translate_usage`: `TRANSLATE_VISITOR_DAILY_CHARS` (60,000 per visitor, then HTTP 429), `DEEPL_VISITOR_DAILY_CHARS` (20,000) and `DEEPL_DAILY_CHARS` (150,000 overall); over a DeepL limit, LibreTranslate is used |
| `auth-email-hook` | off (signed webhook) | Supabase Auth "Send Email" hook; renders templates and sends via Brevo |
| `send-transactional-email` | on | Feedback notification to admin@spoovio.com via Brevo. Built from the saved `feedback` row (body `{ feedbackId }`), sent once per row (`feedback.notified_at`), within 10 minutes of the row being saved, at most 20 per hour. The site doesn't call it at the moment |

Edge Function secrets (Supabase → Edge Functions → Secrets):

| Secret | Used by |
|---|---|
| `BREVO_API_KEY` | `_shared/brevo.ts` |
| `DEEPL_API_KEY` | `translate` (keys ending in `:fx` use `api-free.deepl.com`, others `api.deepl.com`; without it, LibreTranslate is used) |
| `SEND_EMAIL_HOOK_SECRET` | `auth-email-hook` (Standard Webhooks, `v1,whsec_…`) |
| `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME` | Optional sender overrides (default `noreply@ledepost.com`, `Ledepost`) |
| `CRON_AUTH_TOKEN` | `scrape-newsrooms`, `prune-dead-stories` (must match the Vault secret `cron_auth_token`) |

Every email starts with the Ledepost wordmark, loaded from `https://ledepost.com/email/ledepost-logo.png` (`public/email/`, rendered from `src/assets/ledepost-logo.svg`, the same file the site uses). The shared header is `_shared/email-templates/logo.tsx`: `EmailLogo` for React Email templates, `emailLogoHtml()` for plain-HTML emails. Keep that file URL stable, because emails already sent still point to it.

Emails are sent from `noreply@ledepost.com`, which must stay an authenticated domain in Brevo (DKIM, DMARC and `brevo-code` records at the DNS provider).

## CI/CD

**Site** (`.forgejo/workflows/deploy.yml`): runs on every push to `main`. Executes `npm ci && npm run build` and publishes `dist/` with `git-pages/action` to `ledepost.com` and `test.ledepost.com`. It also publishes a one-file site to `www.ledepost.com` that 301-redirects to the apex. `public/_redirects` (`/* /index.html 200`) provides the SPA fallback for deep links.

**Edge Functions** (`.forgejo/workflows/deploy-functions.yml`): manual (`workflow_dispatch`). Takes a space-separated list of function names and runs `supabase functions deploy <fn> --project-ref … --use-api` for each. Requires the repository secret `SUPABASE_ACCESS_TOKEN`. The JWT setting of each function comes from `supabase/config.toml`; any function not listed there is deployed with JWT verification on, so keep the list complete.

**Database**: migrations are not applied by CI. Apply new files in `supabase/migrations` with the Supabase CLI (`supabase db push`) or by running them in the SQL editor, in filename order.

Codeberg's hosted Actions runners require the repository to be public and under a free licence.

## Hosting and DNS

DNS is managed at Papaki.

| Record | Value |
|---|---|
| `ledepost.com` A / AAAA | `217.197.84.141` / `2a0a:4580:103f:c0de::2` (Codeberg Pages) |
| `www`, `test` CNAME | `codeberg.page` |
| `_git-pages-forge-allowlist[.www\|.test]` TXT | `https://codeberg.org/spoovio/ledepost.git` |

Codeberg may change the Pages addresses; watch their announcements. Codeberg Pages doesn't allow custom `Cache-Control` headers, so long-lived caching relies on Vite's hashed asset filenames, and icons are renamed when they change.

## Images and privacy

Story pictures are hotlinked from newsrooms but loaded through [wsrv.nl](https://wsrv.nl), which serves resized WebP copies (400/800/1200 px via `srcset`). The logic is in `src/lib/images.ts`, `useStoryImage`. If wsrv.nl fails, the original image loads, then the "No image" placeholder. wsrv.nl sees readers' IP addresses, which is disclosed on `/privacy` (`src/pages/PrivacyPage.tsx`). Keep that page in step with any new third-party service.

## Link previews

Shared links show `public/social/ledepost-share.png` (1200×630), set via the Open Graph and Twitter tags in `index.html`. The site is a single-page app on static hosting, so every page shares this one preview. Social networks cache previews, so if you change the image, give it a new filename. You can refresh a cached preview with the networks' own debuggers, such as the Facebook Sharing Debugger or the LinkedIn Post Inspector.

## Licence

Copyright © 2026 Ledepost. Licensed under the GNU Affero General Public License v3.0; see `LICENSE`. The Ledepost name and logo are not covered by this licence.
