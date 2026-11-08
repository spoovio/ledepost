// Reads a story page's title, lede, image, date and site name from its
// OpenGraph / meta tags. Used by add-curated-story and add-newsroom-suggestion.

import { safeFetch } from "./safe-fetch.ts";

export interface PageMeta {
  title: string;
  summary: string;
  image: string;
  publishedAt: string | null;
  siteName: string;
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  hellip: "…", mdash: "—", ndash: "–",
  laquo: "«", raquo: "»",
};

export function decodeHtmlEntities(s: string): string {
  if (!s) return s;
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => HTML_ENTITIES[name] ?? m);
}

/** Removes utm_*, fbclid and gclid, lower-cases the host and drops a trailing slash. */
export function normalizeUrl(input: string): string {
  try {
    const u = new URL(input.trim());
    u.hostname = u.hostname.toLowerCase();
    const params = new URLSearchParams();
    u.searchParams.forEach((v, k) => {
      if (!/^utm_/i.test(k) && !/^(fbclid|gclid)$/i.test(k)) params.append(k, v);
    });
    u.search = params.toString();
    u.hash = "";
    let s = u.toString();
    if (s.endsWith("/") && u.pathname !== "/") s = s.slice(0, -1);
    return s;
  } catch {
    return input.trim();
  }
}

/** Host without "www.", e.g. "correctiv.org". */
export function siteDomain(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** True when `host` is `domain` or one of its subdomains. */
export function sameSite(host: string, domain: string): boolean {
  return !!host && !!domain && (host === domain || host.endsWith("." + domain));
}

export function parsePageMeta(rawHtml: string, pageUrl: string): PageMeta {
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

  const summary = pickMeta([
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i,
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+name=["']twitter:description["'][^>]+content=["']([^"']+)["']/i,
  ]);

  const siteName = pickMeta([
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i,
  ]);

  let image = "";
  const rawImage = pickMeta([
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
  ]);
  if (rawImage) {
    try {
      const abs = new URL(rawImage, pageUrl);
      if (abs.protocol === "https:" || abs.protocol === "http:") image = abs.toString();
    } catch { /* ignore bad image addresses */ }
  }

  let publishedAt: string | null = null;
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

  return { title: ogTitle || htmlTitle, summary, image, publishedAt, siteName };
}

/** Fetches a public web page (see safe-fetch.ts) and reads its metadata. Null if it can't be read. */
export async function fetchPageMeta(url: string): Promise<PageMeta | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await safeFetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LedepostBot/1.0; +https://ledepost.com)",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en,fr;q=0.8",
      },
    });
    if (!res || !res.ok) return null;
    const rawHtml = (await res.text()).slice(0, 500_000); // cap for safety
    return parsePageMeta(rawHtml, url);
  } catch (e) {
    console.warn("[page-meta] fetch failed", url, String(e));
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
