import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Translates story titles and ledes.
//
// 1. Shared cache: every text is looked up in public.translations first, so
//    each story is translated once per language for all readers.
// 2. DeepL (when DEEPL_API_KEY is set) for anything not cached.
// 3. LibreTranslate public instances as a backup, e.g. when DeepL is down or
//    its character allowance has run out.
//
// Daily limits (counted only for text that isn't cached yet, in
// public.translate_usage; visitors are told apart by a hash of their IP):
//   TRANSLATE_VISITOR_DAILY_CHARS  (default 60000) – all new text per visitor;
//                                  over it the visitor gets "try again tomorrow".
//   DEEPL_VISITOR_DAILY_CHARS      (default 20000) – DeepL text per visitor.
//   DEEPL_DAILY_CHARS              (default 150000) – DeepL text for everyone.
//   Over a DeepL limit the text goes to LibreTranslate instead.

const LIBRE_DEFAULT_ENDPOINT = "https://translate.disroot.org";
const LIBRE_FALLBACK_ENDPOINTS = ["https://lt.vern.cc", "https://translate.terraprint.co"];

// App language code -> LibreTranslate code.
const LIBRE_CODE_MAP: Record<string, string> = {
  zh: "zh-Hans",
  "zh-cn": "zh-Hans",
  "zh-tw": "zh-Hant",
  no: "nb",
  nn: "nb",
  "pt-br": "pt-BR",
};

// App language code -> DeepL target code. Anything else is upper-cased.
const DEEPL_CODE_MAP: Record<string, string> = {
  en: "EN-GB",
  pt: "PT-PT",
  "pt-br": "PT-BR",
  zh: "ZH-HANS",
  "zh-cn": "ZH-HANS",
  "zh-tw": "ZH-HANT",
  no: "NB",
  nn: "NB",
};

const MAX_TEXTS = 10;
const MAX_CHARS = 5000;

function envInt(name: string, fallback: number): number {
  const n = Number(Deno.env.get(name));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
const VISITOR_DAILY = envInt("TRANSLATE_VISITOR_DAILY_CHARS", 60_000);
const DEEPL_VISITOR_DAILY = envInt("DEEPL_VISITOR_DAILY_CHARS", 20_000);
const DEEPL_DAILY = envInt("DEEPL_DAILY_CHARS", 150_000);

type Item = { text: string; source: string };
type Provider = "deepl" | "libretranslate";
// deno-lint-ignore no-explicit-any
type Admin = any;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "unknown";
}

// Counts `chars` against a daily limit. If the counter can't be reached we
// allow the request rather than break translation for everyone.
async function take(admin: Admin, bucket: string, chars: number, limit: number): Promise<boolean> {
  const { data, error } = await admin.rpc("translate_usage_take", {
    _bucket: bucket,
    _chars: chars,
    _limit: limit,
  });
  if (error) {
    console.error("usage counter unavailable", error.message);
    return true;
  }
  return data === true;
}

// ---------- DeepL ----------

async function translateWithDeepL(texts: string[], target: string, apiKey: string): Promise<Item[]> {
  // Keys ending in ":fx" belong to DeepL's free/developer API host.
  const host = apiKey.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: texts,
      target_lang: DEEPL_CODE_MAP[target] ?? target.toUpperCase(),
    }),
  });
  if (!res.ok) {
    // 456 = character allowance used up, 429 = too many requests.
    const detail = await res.text();
    throw new Error(`DeepL HTTP ${res.status}: ${detail.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    translations?: { text?: string; detected_source_language?: string }[];
  };
  const out = data.translations ?? [];
  if (out.length !== texts.length) throw new Error("DeepL returned an unexpected number of translations");
  return out.map((t, i) => ({
    text: t.text ?? texts[i],
    source: (t.detected_source_language ?? "").toLowerCase(),
  }));
}

// ---------- LibreTranslate ----------

async function translateWithLibre(texts: string[], target: string): Promise<Item[]> {
  const configured = Deno.env.get("LIBRETRANSLATE_URL");
  const apiKey = Deno.env.get("LIBRETRANSLATE_API_KEY") ?? "";
  const libreTarget = LIBRE_CODE_MAP[target] ?? target;
  const endpoints = [configured || LIBRE_DEFAULT_ENDPOINT, ...LIBRE_FALLBACK_ENDPOINTS]
    .map((e) => e.replace(/\/+$/, ""))
    .filter((e, i, arr) => arr.indexOf(e) === i);

  let lastError = "";
  for (const endpoint of endpoints) {
    try {
      const items: Item[] = [];
      for (const text of texts) {
        const res = await fetch(`${endpoint}/translate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Some public instances reject unknown clients; a plain CLI agent passes.
            "User-Agent": "curl/8.5.0",
            Accept: "application/json",
          },
          body: JSON.stringify({
            q: text,
            source: "auto",
            target: libreTarget,
            format: "text",
            ...(apiKey ? { api_key: apiKey } : {}),
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        if (!(res.headers.get("content-type") ?? "").includes("json")) {
          throw new Error(`Non-JSON response: ${(await res.text()).slice(0, 200)}`);
        }
        const data = (await res.json()) as {
          translatedText?: string;
          detectedLanguage?: { language?: string };
        };
        items.push({ text: data.translatedText ?? text, source: data.detectedLanguage?.language ?? "" });
      }
      return items;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      console.error(`[${endpoint}] ${lastError}`);
    }
  }
  throw new Error(`LibreTranslate failed: ${lastError}`);
}

// ---------- Handler ----------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const body = payload as { texts?: unknown; target?: unknown };
  const target = typeof body.target === "string" ? body.target.trim().toLowerCase() : "";
  if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(target)) {
    return json({ error: "`target` must be a language code" }, 400);
  }
  if (!Array.isArray(body.texts) || body.texts.length === 0) {
    return json({ error: "`texts` must be a non-empty array of strings" }, 400);
  }
  if (body.texts.length > MAX_TEXTS) {
    return json({ error: `texts may contain at most ${MAX_TEXTS} items` }, 400);
  }
  const texts: string[] = [];
  for (const t of body.texts) {
    if (typeof t !== "string") return json({ error: "`texts` must contain strings only" }, 400);
    if (t.length > MAX_CHARS) return json({ error: `Each text must be ${MAX_CHARS} characters or fewer` }, 400);
    texts.push(t);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const results: (Item | undefined)[] = texts.map((t) => (t.trim() ? undefined : { text: t, source: "" }));
  const hashes = await Promise.all(texts.map(sha256));

  // 1. Shared cache.
  const wanted = [...new Set(hashes.filter((_, i) => !results[i]))];
  if (wanted.length > 0) {
    const { data: cached, error } = await supabase
      .from("translations")
      .select("source_hash, translated_text, source_lang")
      .eq("target", target)
      .in("source_hash", wanted);
    if (error) console.error("cache read failed", error.message);
    const byHash = new Map((cached ?? []).map((r) => [r.source_hash, r]));
    hashes.forEach((h, i) => {
      const hit = byHash.get(h);
      if (!results[i] && hit) results[i] = { text: hit.translated_text, source: hit.source_lang };
    });
  }

  // 2. Translate what's left, once per distinct text.
  const missing: { hash: string; text: string }[] = [];
  hashes.forEach((h, i) => {
    if (!results[i] && !missing.some((m) => m.hash === h)) missing.push({ hash: h, text: texts[i] });
  });

  let provider: Provider | "cache" = "cache";
  if (missing.length > 0) {
    const toTranslate = missing.map((m) => m.text);
    const chars = toTranslate.reduce((n, t) => n + t.length, 0);
    const visitor = await sha256(`ledepost-visitor:${clientIp(req)}`);

    if (!(await take(supabase, `v:${visitor}`, chars, VISITOR_DAILY))) {
      return json({ error: "Daily translation limit reached. Please try again tomorrow." }, 429);
    }

    let translated: Item[] | null = null;

    const deeplKey = Deno.env.get("DEEPL_API_KEY");
    const deeplAllowed =
      !!deeplKey &&
      (await take(supabase, `d:${visitor}`, chars, DEEPL_VISITOR_DAILY)) &&
      (await take(supabase, "d:__all__", chars, DEEPL_DAILY));
    if (deeplKey && deeplAllowed) {
      try {
        translated = await translateWithDeepL(toTranslate, target, deeplKey);
        provider = "deepl";
      } catch (e) {
        console.error(e instanceof Error ? e.message : String(e));
      }
    }
    if (!translated) {
      try {
        translated = await translateWithLibre(toTranslate, target);
        provider = "libretranslate";
      } catch (e) {
        console.error(e instanceof Error ? e.message : String(e));
      }
    }
    if (!translated) {
      return json({ error: "Translation is unavailable right now. Please try again later." }, 502);
    }

    const byHash = new Map(missing.map((m, i) => [m.hash, translated![i]]));
    hashes.forEach((h, i) => {
      if (!results[i]) results[i] = byHash.get(h);
    });

    const { error } = await supabase.from("translations").upsert(
      missing.map((m, i) => ({
        source_hash: m.hash,
        target,
        translated_text: translated![i].text,
        source_lang: translated![i].source,
        provider,
      })),
      { onConflict: "source_hash,target", ignoreDuplicates: true },
    );
    if (error) console.error("cache write failed", error.message);
  }

  return json({ items: results as Item[], provider });
});
