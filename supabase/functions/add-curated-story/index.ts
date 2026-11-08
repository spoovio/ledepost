import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { publicWebUrl, safeFetch } from "../_shared/safe-fetch.ts";

function normalizeUrl(input: string): string {
  try {
    const u = new URL(input.trim());
    u.hostname = u.hostname.toLowerCase();
    const params = new URLSearchParams();
    u.searchParams.forEach((v, k) => {
      if (!/^utm_/i.test(k) && !/^(fbclid|gclid)$/i.test(k)) params.append(k, v);
    });
    u.search = params.toString();
    let s = u.toString();
    if (s.endsWith("/") && u.pathname !== "/") s = s.slice(0, -1);
    return s;
  } catch {
    return input.trim();
  }
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "story";
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  hellip: "…", mdash: "—", ndash: "–",
  laquo: "«", raquo: "»",
};
function decodeHtmlEntities(s: string): string {
  if (!s) return s;
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => HTML_ENTITIES[name] ?? m);
}


Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const newsroomId = body?.newsroom_id as string | undefined;
    const rawUrl = body?.url as string | undefined;
    if (!newsroomId || !rawUrl) return json({ error: "newsroom_id and url required" }, 400);
    // Only public web pages: no javascript: links, no private or internal addresses.
    if (!publicWebUrl(rawUrl)) {
      return json({ error: "Please paste the story's web address, starting with https://" }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: membership } = await admin
      .from("newsroom_members")
      .select("id")
      .eq("newsroom_id", newsroomId)
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle();
    if (!membership) return json({ error: "Not a newsroom owner" }, 403);

    const normalized = normalizeUrl(rawUrl);
    const parsed = new URL(normalized);

    // Dedupe — check existing stories for this normalized URL
    const { data: existing } = await admin
      .from("stories")
      .select("id, url")
      .eq("newsroom_id", newsroomId);
    if (existing?.some((s) => s.url && normalizeUrl(s.url) === normalized)) {
      return json({ error: "This story has already been added." }, 409);
    }

    // Fetch metadata via plain HTTP + OpenGraph / JSON-LD parse
    let title = parsed.hostname;
    let summary = "";
    let image = "";
    let publishedAt: string | null = null;
    let rawHtml = "";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await safeFetch(normalized, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; LedepostBot/1.0; +https://ledepost.com)",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "en,fr;q=0.8",
        },
      }).catch((e) => { console.warn("[add-curated-story] fetch failed", e); return null; });
      clearTimeout(timeout);
      if (res && res.ok) {
        rawHtml = (await res.text()).slice(0, 500_000); // cap for safety
      }
    } catch (e) {
      console.warn("[add-curated-story] fetch error", e);
    }

    if (rawHtml) {
      const pickMeta = (patterns: RegExp[]): string => {
        for (const re of patterns) {
          const m = rawHtml.match(re);
          if (m && m[1]) return decodeHtmlEntities(m[1].trim());
        }
        return "";
      };
      const ogTitle = pickMeta([
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
        /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
      ]);
      const htmlTitle = (() => {
        const m = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        return m ? decodeHtmlEntities(m[1].replace(/\s+/g, " ").trim()) : "";
      })();
      title = ogTitle || htmlTitle || title;

      summary = pickMeta([
        /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+name=["']twitter:description["'][^>]+content=["']([^"']+)["']/i,
      ]);

      const rawImage = pickMeta([
        /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
      ]);
      if (rawImage) {
        try {
          const abs = new URL(rawImage, normalized);
          if (abs.protocol === "https:" || abs.protocol === "http:") image = abs.toString();
        } catch { /* ignore bad image addresses */ }
      }

      const datePatterns = [
        /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+name=["'](?:date|pubdate|publish-date|publication_date|sailthru\.date)["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+itemprop=["']datePublished["'][^>]+content=["']([^"']+)["']/i,
        /<time[^>]+datetime=["']([^"']+)["']/i,
        /"datePublished"\s*:\s*"([^"]+)"/i,
      ];
      for (const re of datePatterns) {
        const m = rawHtml.match(re);
        if (m && m[1]) {
          const d = new Date(m[1]);
          if (!isNaN(d.getTime())) { publishedAt = d.toISOString(); break; }
        }
      }
    }


    const slug = slugify(title) + "-" + crypto.randomUUID().slice(0, 8);

    const { error: insErr } = await admin.from("stories").insert({
      newsroom_id: newsroomId,
      slug,
      title,
      summary,
      featured_image: image || null,
      url: normalized,
      source: "manual",
      added_by: user.id,
      published_at: publishedAt ?? new Date().toISOString(),
    });
    if (insErr) return json({ error: insErr.message }, 500);

    return json({ success: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
