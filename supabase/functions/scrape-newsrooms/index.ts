// Scrape newsroom posts from RSS feeds or sitemaps and upsert into `stories`.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { classifyCategoriesSmart } from "../_shared/categorize.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Newsroom = {
  id: string;
  slug: string;
  name: string;
  feed_url: string | null;
  sitemap_url: string | null;
  article_url_pattern: string | null;
};

type Item = {
  url: string;
  title: string;
  summary: string | null;
  published_at: string;
  featured_image: string | null;
};

const MIN_DATE_MS = Date.parse("2026-01-01T00:00:00Z");
const UA = "LedepostBot/1.0 (+https://ledepost.com)";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || crypto.randomUUID().slice(0, 8);
}

function stripHtml(s: string): string {
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function pick(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = xml.match(re);
  if (!m) return null;
  let v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) v = cdata[1];
  return v.trim() || null;
}

function pickAttr(xml: string, tag: string, attr: string): string | null {
  const re = new RegExp(`<${tag}\\b[^>]*\\b${attr}=["']([^"']+)["']`, "i");
  const m = xml.match(re);
  return m ? m[1] : null;
}

function extractItems(xml: string, type: "rss" | "atom"): string[] {
  const tag = type === "rss" ? "item" : "entry";
  const re = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, "gi");
  return xml.match(re) ?? [];
}

async function parseFeed(url: string): Promise<Item[]> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/rss+xml, application/xml, text/xml, */*" } });
  if (!res.ok) throw new Error(`Feed ${url} -> ${res.status}`);
  const xml = await res.text();
  const isAtom = /<feed[\s>]/i.test(xml) && !/<rss[\s>]/i.test(xml);
  const items = extractItems(xml, isAtom ? "atom" : "rss");
  // Google News RSS titles are suffixed with " - Publisher"; strip it.
  const isGoogleNews = /news\.google\.com\//i.test(url);
  const out: Item[] = [];
  for (const raw of items) {
    let link: string | null = null;
    if (isAtom) {
      link =
        pickAttr(raw, "link", "href") ??
        pick(raw, "id");
    } else {
      link = pick(raw, "link");
    }
    if (!link) continue;
    let title = stripHtml(pick(raw, "title") ?? "");
    if (!title) continue;
    if (isGoogleNews) {
      // Titles look like "Article title - Publisher". Drop the final " - <publisher>" segment.
      title = title.replace(/\s+-\s+[^-]+$/u, "").trim();
    }
    const desc =
      pick(raw, "description") ??
      pick(raw, "summary") ??
      pick(raw, "content:encoded") ??
      pick(raw, "content") ??
      null;
    let summary = desc ? stripHtml(desc).slice(0, 500) : null;
    // Google News description is just an anchor + publisher name; not useful.
    if (isGoogleNews) summary = null;
    const dateStr =
      pick(raw, "pubDate") ??
      pick(raw, "published") ??
      pick(raw, "updated") ??
      pick(raw, "dc:date") ??
      new Date().toISOString();
    const published_at = new Date(dateStr).toISOString();
    let featured_image: string | null =
      pickAttr(raw, "media:content", "url") ??
      pickAttr(raw, "media:thumbnail", "url") ??
      pickAttr(raw, "enclosure", "url") ??
      null;
    if (!featured_image) {
      const imgMatch = (pick(raw, "content:encoded") ?? pick(raw, "description") ?? "").match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch) featured_image = imgMatch[1];
    }
    out.push({ url: link, title, summary, published_at, featured_image });
  }
  return out;
}

async function parseSitemap(url: string, pattern: string | null): Promise<Item[]> {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`Sitemap ${url} -> ${res.status}`);
  const xml = await res.text();
  // Recurse into sub-sitemaps if this is an index
  if (/<sitemapindex[\s>]/i.test(xml)) {
    const sub = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim());
    const all: Item[] = [];
    for (const s of sub.slice(0, 10)) {
      try { all.push(...(await parseSitemap(s, pattern))); } catch (_) { /* ignore */ }
    }
    return all;
  }
  const urlBlocks = xml.match(/<url\b[\s\S]*?<\/url>/gi) ?? [];
  const re = pattern ? new RegExp(pattern) : null;
  const out: Item[] = [];
  for (const block of urlBlocks) {
    const loc = pick(block, "loc");
    if (!loc) continue;
    if (re && !re.test(loc)) continue;
    const lastmod = pick(block, "lastmod") ?? pick(block, "news:publication_date") ?? new Date().toISOString();
    const newsTitle = pick(block, "news:title");
    out.push({
      url: loc,
      title: newsTitle ? stripHtml(newsTitle) : loc.split("/").filter(Boolean).pop()?.replace(/[-_]/g, " ") ?? loc,
      summary: null,
      published_at: new Date(lastmod).toISOString(),
      featured_image: null,
    });
  }
  return out;
}

// Jina Reader — free, no API key required (rate-limited but sufficient).
// https://r.jina.ai/<URL> returns clean markdown; append `Accept: application/json` for structured metadata.
const JINA_READER = "https://r.jina.ai/";

type MapLink = { url: string; title?: string; description?: string };

const MONTHS = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember|t)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
const DATE_RE = new RegExp(`(\\d{1,2}\\s+${MONTHS}\\s+\\d{4}|${MONTHS}\\s+\\d{1,2},?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2})`, "i");

async function jinaFetchJson(url: string): Promise<{ title?: string; description?: string; content?: string; metadata?: Record<string, string> } | null> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 25_000);
    const res = await fetch(JINA_READER + url, {
      headers: { "Accept": "application/json", "User-Agent": UA, "X-Return-Format": "markdown" },
      signal: ctl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data ?? null;
  } catch { return null; }
}

async function jinaScrapeMeta(url: string): Promise<{ published_at: string | null; image: string | null; title?: string; summary?: string }> {
  const data = await jinaFetchJson(url);
  if (!data) return { published_at: null, image: null };
  const meta = data.metadata ?? {};
  const image = meta["og:image"] || meta["twitter:image"] || null;
  const dateStr =
    meta["article:published_time"] ||
    meta["og:article:published_time"] ||
    meta["datePublished"] ||
    meta["publishdate"] ||
    meta["date"] ||
    null;
  let published_at: string | null = null;
  if (dateStr) {
    const t = Date.parse(dateStr);
    if (Number.isFinite(t)) published_at = new Date(t).toISOString();
  }
  // Fallback: look for a date in the first ~800 chars of the markdown content
  // (many sites render "By Author · 9 July 2026" near the top of the article).
  if (!published_at && data.content) {
    const m = data.content.slice(0, 1200).match(DATE_RE);
    if (m) {
      const t = Date.parse(m[1]);
      if (Number.isFinite(t)) published_at = new Date(t).toISOString();
    }
  }
  return {
    published_at,
    image,
    title: meta["og:title"] || data.title,
    summary: meta["og:description"] || meta["description"] || data.description,
  };
}

// Extract post links + dates from a newsroom homepage via Jina Reader.
// The markdown listing typically looks like:
//   #### Title #### Title Summary 9 July 2026 Author](https://.../posts/slug)
// We walk each `](url)` match, filter by pattern, and grab the nearest prior date.
async function jinaHomepageLinks(website: string, pattern: string | null): Promise<Item[]> {
  const data = await jinaFetchJson(website);
  if (!data?.content) return [];
  const md = data.content;
  const re = pattern ? new RegExp(pattern) : null;
  const items = new Map<string, Item>();
  const linkRe = /\]\((https?:\/\/[^)\s]+)\)/g;
  const origin = new URL(website).origin;
  for (const m of md.matchAll(linkRe)) {
    const url = m[1].split("#")[0];
    if (!url.startsWith(origin)) continue;
    if (re && !re.test(url)) continue;
    if (items.has(url)) continue;
    const start = Math.max(0, (m.index ?? 0) - 400);
    const window = md.slice(start, m.index);
    // Find last date occurrence within the window
    let lastDate: string | null = null;
    const dateGlobal = new RegExp(DATE_RE.source, "gi");
    for (const dm of window.matchAll(dateGlobal)) lastDate = dm[1];
    // Nearest preceding heading for title
    const titleMatch = window.match(/#{2,5}\s+([^\n#]{5,200})\s*$/);
    let published_at = "";
    if (lastDate) {
      const t = Date.parse(lastDate);
      if (Number.isFinite(t)) published_at = new Date(t).toISOString();
    }
    items.set(url, {
      url,
      title: titleMatch ? titleMatch[1].trim() : "",
      summary: null,
      published_at,
      featured_image: null,
    });
  }
  return [...items.values()];
}

async function scrapeViaJina(website: string, pattern: string | null, cutoffMs: number): Promise<Item[]> {
  const candidates = await jinaHomepageLinks(website, pattern);
  const concurrency = 6;
  const out: Item[] = [];
  for (let i = 0; i < candidates.length; i += concurrency) {
    const batch = candidates.slice(i, i + concurrency);
    const enriched = await Promise.all(batch.map(async (c) => {
      // Try cheap direct fetch first; fall back to Jina Reader for blocked sites.
      const og = await enrichFromOg(c);
      let published_at = og.published_at || c.published_at;
      let featured_image = og.featured_image;
      let title = og.title || c.title;
      let summary = og.summary;
      if (!published_at || !Date.parse(published_at)) {
        const m = await jinaScrapeMeta(c.url);
        if (m.published_at) published_at = m.published_at;
        if (!featured_image && m.image) featured_image = m.image;
        if (!title && m.title) title = m.title;
        if (!summary && m.summary) summary = stripHtml(m.summary).slice(0, 500);
      }
      if (!published_at) return null;
      const ts = Date.parse(published_at);
      if (!Number.isFinite(ts) || ts < cutoffMs) return null;
      if (!title) return null;
      return { url: c.url, title: stripHtml(title).slice(0, 300), summary: summary || null, published_at, featured_image } as Item;
    }));
    for (const it of enriched) if (it) out.push(it);
  }
  return out;
}



async function fetchHomepageLinks(website: string, pattern: string | null): Promise<Item[]> {
  try {
    const res = await fetch(website, { headers: { "User-Agent": UA } });
    if (!res.ok) return [];
    const html = await res.text();
    const re = pattern ? new RegExp(pattern) : null;
    const origin = new URL(website).origin;
    const urls = new Set<string>();
    for (const m of html.matchAll(/<a\b[^>]+href=["']([^"']+)["']/gi)) {
      let href = m[1];
      try { href = new URL(href, website).toString(); } catch { continue; }
      if (!href.startsWith(origin)) continue;
      href = href.split("#")[0];
      if (re && !re.test(href)) continue;
      urls.add(href);
    }
    return [...urls].slice(0, 40).map((u) => ({
      url: u, title: "", summary: null, published_at: "", featured_image: null,
    }));
  } catch { return []; }
}

async function enrichFromOg(item: Item): Promise<Item> {
  try {
    const res = await fetch(item.url, { headers: { "User-Agent": UA } });
    if (!res.ok) return item;
    const html = await res.text();
    const head = html.slice(0, 300_000);
    const ogTitle = head.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
    const ogDesc = head.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1]
      ?? head.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1];
    const ogImg = head.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1];
    // Try to extract the original publish date from common locations
    let publishedRaw: string | undefined =
      head.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
      head.match(/<meta[^>]+name=["']article:published_time["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
      head.match(/<meta[^>]+name=["'](?:date|pubdate|publish[-_ ]?date|publication[-_ ]?date|dc\.date(?:\.issued)?)["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
      head.match(/<meta[^>]+itemprop=["']datePublished["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
      html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1];

    // Slug-scoped lookup in embedded JSON (Next.js sites like Investigate Europe expose
    // { "slug": "...", "publishDate": "..." } inside __NEXT_DATA__; without scoping, the
    // regex would pick a related-article's date rather than this URL's own date).
    if (!publishedRaw) {
      const slugMatch = item.url.replace(/\/$/, "").match(/\/([^/?#]+)$/);
      if (slugMatch) {
        const slug = slugMatch[1];
        const esc = slug.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
        publishedRaw =
          html.match(new RegExp(`"slug"\\s*:\\s*"${esc}"[\\s\\S]{0,800}?"(?:publishDate|datePublished|publishedAt)"\\s*:\\s*"([^"]+)"`, "i"))?.[1] ??
          html.match(new RegExp(`"(?:publishDate|datePublished|publishedAt)"\\s*:\\s*"([^"]+)"[\\s\\S]{0,800}?"slug"\\s*:\\s*"${esc}"`, "i"))?.[1];
      }
    }

    if (!publishedRaw) {
      publishedRaw =
        html.match(/"publishDate"\s*:\s*"([^"]+)"/i)?.[1] ??
        html.match(/"publishedAt"\s*:\s*"([^"]+)"/i)?.[1] ??
        html.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1];
    }

    let published_at = item.published_at;
    if (publishedRaw) {
      const t = Date.parse(publishedRaw);
      if (Number.isFinite(t)) published_at = new Date(t).toISOString();
    }
    return {
      ...item,
      title: ogTitle ? stripHtml(ogTitle) : item.title,
      summary: ogDesc ? stripHtml(ogDesc).slice(0, 500) : item.summary,
      featured_image: item.featured_image || ogImg || null,
      published_at,
    };
  } catch (_) {
    return item;
  }
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const expected = Deno.env.get("CRON_AUTH_TOKEN");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authz = req.headers.get("authorization") ?? "";
  const cronOk = expected && req.headers.get("x-cron-auth") === expected;
  const svcOk = serviceKey && authz === `Bearer ${serviceKey}`;
  if (!cronOk && !svcOk) {


    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = serviceKey;
  console.log("env check", { hasUrl: !!url, hasKey: !!key, keyLen: key?.length, keyPrefix: key?.slice(0, 12) });
  if (!url || !key) {
    return new Response(JSON.stringify({ error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  // Optional ?slug=<newsroom-slug> filter for on-demand testing.
  const reqUrl = new URL(req.url);
  const slugFilter = reqUrl.searchParams.get("slug");

  let query = supabase
    .from("newsrooms")
    .select("id, slug, name, feed_url, sitemap_url, article_url_pattern, website, last_scraped_at");
  if (slugFilter) query = query.eq("slug", slugFilter);
  const { data: newsrooms, error } = await query;

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const report: Record<string, { fetched: number; inserted: number; cutoff?: string; error?: string }> = {};

  // Process all newsrooms in parallel so a slow site doesn't block the rest.
  // Each newsroom has its own try/catch so one failure doesn't break the batch.
  // Per-newsroom cutoff computed below. For a first-time scrape (no last_scraped_at)
  // we fetch the initial window; subsequent runs only pick up stories added since
  // the previous scrape. Older stories are never deleted anymore.
  const INITIAL_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
  const runStartIso = new Date().toISOString();

  await Promise.allSettled((newsrooms as (Newsroom & { website: string | null; last_scraped_at: string | null })[]).map(async (nr) => {
    const cutoff = Math.max(
      MIN_DATE_MS,
      nr.last_scraped_at ? Date.parse(nr.last_scraped_at) : Date.now() - INITIAL_WINDOW_MS
    );
    const cutoffIso = new Date(cutoff).toISOString();
    const r = { fetched: 0, inserted: 0, cutoff: cutoffIso } as { fetched: number; inserted: number; cutoff?: string; error?: string };
    try {
      let items: Item[] = [];
      if (nr.feed_url) items = await parseFeed(nr.feed_url);
      else if (nr.sitemap_url) items = await parseSitemap(nr.sitemap_url, nr.article_url_pattern);
      else if (nr.website) items = await scrapeViaJina(nr.website, nr.article_url_pattern, cutoff);
      else throw new Error("No feed_url, sitemap_url, or website configured");

      // Feed dates are reliable; sitemap dates are often stale — filter feed items now,
      // but defer the sitemap cutoff until after per-URL enrichment.
      if (nr.feed_url) items = items.filter((it) => new Date(it.published_at).getTime() >= cutoff);
      r.fetched = items.length;


      if (nr.sitemap_url && !nr.feed_url) {
        // Sitemaps often lag behind (stale `lastmod`, missing recent URLs).
        // Prepend homepage anchor + Jina Reader links so the freshest posts are
        // processed first (sitemaps can list thousands of URLs alphabetically,
        // which would push new posts past our per-newsroom enrichment budget).
        if (nr.website) {
          const [home, jina] = await Promise.all([
            fetchHomepageLinks(nr.website, nr.article_url_pattern),
            jinaHomepageLinks(nr.website, nr.article_url_pattern),
          ]);
          const seen = new Set<string>();
          const merged: Item[] = [];
          for (const src of [jina, home, items]) {
            for (const it of src) {
              if (seen.has(it.url)) continue;
              seen.add(it.url);
              merged.push(it);
            }
          }
          items = merged;
        }
        // Enrich each candidate: direct fetch first, then Jina Reader for date/image fallback.
        const enriched: Item[] = [];
        for (const it of items.slice(0, 40)) {

          let e = await enrichFromOg(it);
          if (!e.published_at || !Date.parse(e.published_at)) {
            const m = await jinaScrapeMeta(it.url);
            if (m.published_at) e = { ...e, published_at: m.published_at };
            if (!e.featured_image && m.image) e = { ...e, featured_image: m.image };
            if (!e.title && m.title) e = { ...e, title: m.title };
            if (!e.summary && m.summary) e = { ...e, summary: stripHtml(m.summary).slice(0, 500) };
          }
          enriched.push(e);
        }
        // Re-apply the cutoff using the real dates discovered during enrichment.
        items = enriched.filter((it) => it.title && it.published_at && new Date(it.published_at).getTime() >= cutoff);
      }



      // Backfill missing featured images for feed items via OG scraping (parallel, capped).
      const missingImg = items.filter((it) => !it.featured_image).slice(0, 25);
      if (missingImg.length) {
        const fixed = await Promise.all(missingImg.map((it) => enrichFromOg(it)));
        const map = new Map(fixed.map((f) => [f.url, f]));
        items = items.map((it) => map.get(it.url) ?? it);
      }

      // Upsert stories in parallel for this newsroom. Don't include categories
      // in the upsert (would overwrite owner-set values); set them in a
      // follow-up update gated on the array still being empty.
      const results = await Promise.allSettled(items.map(async (it) => {
        const slug = `${nr.slug}-${slugify(it.title)}`.slice(0, 120);
        const res = await supabase.from("stories").upsert({
          newsroom_id: nr.id,
          url: it.url,
          slug,
          title: it.title,
          summary: it.summary,
          featured_image: it.featured_image,
          published_at: it.published_at,
        }, { onConflict: "newsroom_id,url" });
        if (!res.error) {
          const cats = await classifyCategoriesSmart(it.title, it.summary);
          if (cats.length > 0) {
            // Only apply when owner hasn't categorized: categories array is empty AND legacy single column is null.
            await supabase.from("stories")
              .update({ categories: cats, category: cats[0] })
              .eq("newsroom_id", nr.id)
              .eq("url", it.url)
              .eq("categories", "{}");
          }
        }
        return res;
      }));
      r.inserted = results.filter((x) => x.status === "fulfilled" && !(x.value as { error: unknown }).error).length;


      await supabase.from("newsrooms").update({ last_scraped_at: new Date().toISOString() }).eq("id", nr.id);

    } catch (e) {
      r.error = e instanceof Error ? e.message : String(e);
      console.error(`[${nr.slug}]`, r.error);
    }
    report[nr.slug] = r;
  }));

  // Fan out notifications for newly-inserted stories in this run.
  // Idempotent: unique index (user_id, newsroom_id, last_story_id) prevents duplicates.
  const notificationsReport: Record<string, number> = {};
  try {
    const { data: newStories } = await supabase
      .from("stories")
      .select("id, newsroom_id, created_at")
      .gte("created_at", runStartIso)
      .order("created_at", { ascending: false });

    const byNewsroom = new Map<string, { count: number; last_story_id: string }>();
    for (const s of (newStories ?? []) as { id: string; newsroom_id: string }[]) {
      const cur = byNewsroom.get(s.newsroom_id);
      if (cur) cur.count += 1;
      else byNewsroom.set(s.newsroom_id, { count: 1, last_story_id: s.id });
    }

    if (byNewsroom.size > 0) {
      const newsroomIds = [...byNewsroom.keys()];
      const { data: nrRows } = await supabase
        .from("newsrooms")
        .select("id, slug")
        .in("id", newsroomIds);
      const slugToId = new Map<string, string>();
      for (const n of (nrRows ?? []) as { id: string; slug: string }[]) slugToId.set(n.slug, n.id);

      const slugs = (nrRows ?? []).map((n: { slug: string }) => n.slug);
      const { data: follows } = await supabase
        .from("user_follows")
        .select("user_id, newsroom_slug")
        .in("newsroom_slug", slugs);

      const rows: { user_id: string; newsroom_id: string; story_count: number; last_story_id: string }[] = [];
      for (const f of (follows ?? []) as { user_id: string; newsroom_slug: string }[]) {
        const nid = slugToId.get(f.newsroom_slug);
        if (!nid) continue;
        const info = byNewsroom.get(nid);
        if (!info) continue;
        rows.push({ user_id: f.user_id, newsroom_id: nid, story_count: info.count, last_story_id: info.last_story_id });
      }

      if (rows.length > 0) {
        const ins = await supabase.from("notifications").upsert(rows, {
          onConflict: "user_id,newsroom_id,last_story_id",
          ignoreDuplicates: true,
        });
        notificationsReport.attempted = rows.length;
        notificationsReport.error = ins.error ? 1 : 0;
      }
    }

    // Cleanup notifications older than 30 days.
    await supabase
      .from("notifications")
      .delete()
      .lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
  } catch (e) {
    console.error("notifications", e);
  }

  return new Response(JSON.stringify({ ok: true, report, notifications: notificationsReport }, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
