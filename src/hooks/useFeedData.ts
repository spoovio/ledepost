import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Newsroom {
  id: string; // slug
  name: string;
  logo: string;
  location: string;
  description: string;
  website: string;
  isPaywalled: boolean;
}

export interface Story {
  id: string; // slug
  newsroomId: string; // newsroom slug
  title: string;
  summary: string;
  featuredImage: string;
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
  url: string;
  /** When the newsroom pinned this story to the top of its page, if it did. */
  featuredAt: string | null;
}

const FALLBACK_IMG = "/placeholder.svg";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ldquo: "\u201C", rdquo: "\u201D", lsquo: "\u2018", rsquo: "\u2019",
  hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", laquo: "\u00AB", raquo: "\u00BB",
};

function decodeEntities(s: string): string {
  if (!s) return s;
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => NAMED_ENTITIES[name] ?? m);
}

export function cleanTitle(s: string): string {
  let decoded = decodeEntities(s ?? "").replace(/\s+/g, " ").trim();
  decoded = decoded.replace(/[\s\.\u2026]*(?:\.{2,}|\u2026)\s*$/u, "").trim();
  if (!decoded) return decoded;
  const first = decoded.match(/\p{L}/u);
  if (!first || first.index === undefined) return decoded;
  const i = first.index;
  return decoded.slice(0, i) + decoded[i].toLocaleUpperCase() + decoded.slice(i + 1);
}

export function cleanText(s: string): string {
  return decodeEntities(s ?? "").replace(/\s+/g, " ").trim();
}

async function fetchAll(): Promise<{ newsrooms: Newsroom[]; stories: Story[] }> {
  const storyColumns =
    "id, slug, newsroom_id, title, summary, featured_image, published_at, updated_at, created_at, url, is_hidden";
  const loadStories = (columns: string) =>
    supabase.from("stories").select(columns).eq("is_hidden", false).order("published_at", { ascending: false });
  const [nrRes, firstStRes] = await Promise.all([
    supabase.from("newsrooms").select("id, slug, name, logo_url, location, description, website, is_paywalled"),
    loadStories(`${storyColumns}, featured_at`),
  ]);
  // Before the featured-stories migration has run, featured_at doesn't exist
  // yet; fall back to the old columns so the feed keeps working.
  const stRes = firstStRes.error ? await loadStories(storyColumns) : firstStRes;
  const nrRows = nrRes.data ?? [];
  const stRows = (stRes.data ?? []) as unknown as Array<{
    slug: string;
    newsroom_id: string;
    title: string;
    summary: string | null;
    featured_image: string | null;
    published_at: string;
    updated_at: string | null;
    created_at: string;
    url: string | null;
    featured_at?: string | null;
  }>;
  const byId = new Map(nrRows.map((n) => [n.id, n.slug]));
  const newsrooms: Newsroom[] = nrRows.map((n) => ({
    id: n.slug,
    name: n.name,
    logo: n.logo_url ?? FALLBACK_IMG,
    location: n.location ?? "",
    description: n.description ?? "",
    website: n.website ?? "",
    isPaywalled: !!n.is_paywalled,
  }));
  const stories: Story[] = stRows
    .filter((s) => byId.has(s.newsroom_id))
    .map((s) => ({
      id: s.slug,
      newsroomId: byId.get(s.newsroom_id)!,
      title: cleanTitle(s.title),
      summary: cleanText(s.summary ?? ""),
      featuredImage: s.featured_image ?? "",
      publishedAt: s.published_at,
      updatedAt: s.updated_at ?? s.published_at,
      createdAt: s.created_at ?? s.published_at,
      url: s.url ?? "",
      featuredAt: s.featured_at ?? null,
    }));
  return { newsrooms, stories };
}

export function useFeedData() {
  const { data, isLoading } = useQuery({
    queryKey: ["feed-data"],
    queryFn: fetchAll,
  });
  return {
    newsrooms: data?.newsrooms ?? [],
    stories: data?.stories ?? [],
    loading: isLoading,
  };
}
