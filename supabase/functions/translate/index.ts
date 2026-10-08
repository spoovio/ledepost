import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const DEFAULT_ENDPOINT = "https://translate.disroot.org";

// Tried in order when the primary endpoint fails.
const FALLBACK_ENDPOINTS = [
  "https://lt.vern.cc",
  "https://translate.terraprint.co",
];

// The app uses short ISO codes; a few need mapping to LibreTranslate's codes.
const CODE_MAP: Record<string, string> = {
  zh: "zh-Hans",
  "zh-cn": "zh-Hans",
  "zh-tw": "zh-Hant",
  no: "nb",
  nn: "nb",
  "pt-br": "pt-BR",
};

const MAX_TEXTS = 10;
const MAX_CHARS = 5000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeTarget(target: string): string {
  const t = (target ?? "").trim();
  const lower = t.toLowerCase();
  return CODE_MAP[lower] ?? lower.split("-")[0];
}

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
  const target = typeof body.target === "string" ? normalizeTarget(body.target) : "";
  if (!target || target.length > 10) {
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

  const configured = Deno.env.get("LIBRETRANSLATE_URL");
  const apiKey = Deno.env.get("LIBRETRANSLATE_API_KEY") ?? "";

  // Configured instance first (when set), then known-good public mirrors.
  const endpoints = (configured ? [configured, ...FALLBACK_ENDPOINTS] : [DEFAULT_ENDPOINT, ...FALLBACK_ENDPOINTS])
    .map((e) => e.replace(/\/+$/, ""))
    .filter((e, i, arr) => arr.indexOf(e) === i);

  async function translateOne(endpoint: string, text: string) {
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
        target,
        format: "text",
        ...(apiKey ? { api_key: apiKey } : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      throw Object.assign(new Error(`HTTP ${res.status}: ${detail.slice(0, 300)}`), {
        status: res.status,
      });
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("json")) {
      const detail = await res.text();
      throw new Error(`Non-JSON response: ${detail.slice(0, 200)}`);
    }
    return (await res.json()) as {
      translatedText?: string;
      detectedLanguage?: { language?: string };
    };
  }

  let lastError = "";
  for (const endpoint of endpoints) {
    const items: { text: string; source: string }[] = [];
    let failed = false;

    for (const text of texts) {
      if (!text.trim()) {
        items.push({ text, source: "" });
        continue;
      }
      try {
        const data = await translateOne(endpoint, text);
        items.push({
          text: data.translatedText ?? text,
          source: data.detectedLanguage?.language ?? "",
        });
      } catch (e) {
        lastError = e instanceof Error ? e.message : "Unknown error";
        console.error(`[${endpoint}] ${lastError}`);
        failed = true;
        break;
      }
    }

    if (!failed) return json({ items, endpoint });
  }

  return json({ error: "All translation providers failed", details: lastError }, 502);
});
