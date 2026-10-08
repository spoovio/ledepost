# Fix translation using LibreTranslate

## What broke

`src/lib/translate.ts` calls the undocumented endpoint `translate.googleapis.com/translate_a/single?client=gtx` directly from the browser. I called that URL from the sandbox and it returned **HTTP 429 with Google's "Sorry..." block page**, not a translation. Google is now blocking that unofficial client, so every translate call throws — which is what "Translation failed. Try again." and the silently-failing auto-translate look like.

The free backdoor endpoint is gone for good; retrying it cannot work.

## The fix: LibreTranslate

LibreTranslate is open-source and free, with no Lovable dependency and no per-word cost.

1. New edge function `translate` that accepts `{ texts: string[], target: string }` and forwards to a LibreTranslate endpoint (`POST /translate` with `source: "auto"`), returning `{ items: [{ text, source }] }`.
   - Why server-side and not straight from the browser: public LibreTranslate instances usually don't send CORS headers, and any API key must stay off the client.
   - Endpoint read from a `LIBRETRANSLATE_URL` setting, with an API key setting used only if the chosen instance needs one. I'll ask you for these before writing the function.
   - `verify_jwt = true` — translation is already sign-in gated in the UI.
2. Rewrite `src/lib/translate.ts` to call that function instead of Google, keeping the existing exports (`translate`, `translateText`, `getAutoTranslateTarget`, `getTranslationDisclaimer`) and the in-memory cache so `StoryCard`, `SummaryDialog`, `TranslatedText`, and `WelcomeModal` need no changes.
3. Batch title + summary into one request per story instead of two separate calls.
4. Graceful failure: if the instance is down or rate-limited, the UI keeps the original text and shows the existing "Translation failed" toast rather than blank content.

## Which instance to use

Two options, your choice:

- **Public instance** (e.g. `libretranslate.com` with a free API key, or a community mirror) — zero setup, but rate-limited and can go offline.
- **Self-hosted** — a LibreTranslate container on any small VPS or free-tier host. Fully reliable and unlimited, but you maintain it.

I need one URL (and a key if the instance requires one) before implementing.

## Verification

- Call the deployed function with a Greek and a German sample and read the response.
- Then in the app: open a story, tap TRANSLATE, confirm title and summary change and the machine-translation disclaimer appears.

## Technical notes

- Files: new `supabase/functions/translate/index.ts`, entry in `supabase/config.toml`, rewrite of `src/lib/translate.ts`. No component changes.
- Language codes already used in the app (`en`, `el`, `de`, `fr`, ...) match LibreTranslate's codes; `zh`/`ja`/`ko`/`he`/`hi` support depends on the instance's installed models, so unsupported targets will fall back to showing the original text.
