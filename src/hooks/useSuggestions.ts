import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Most stories a newsroom can suggest (also enforced in the database). */
export const MAX_SUGGESTIONS = 6;

/** A story by another newsroom that a newsroom recommends (public.newsroom_suggestions). */
export interface Suggestion {
  id: string;
  /** Slug of the story when it's on Ledepost. */
  storySlug: string | null;
  sourceName: string;
  /** Slug of the source newsroom when it's on Ledepost. */
  sourceSlug: string | null;
  url: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: string | null;
  position: number;
}

type Row = {
  id: string;
  story_slug: string | null;
  source_name: string;
  url: string;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  position: number;
  source: { slug: string } | null;
};

const COLUMNS =
  "id, story_slug, source_name, url, title, summary, image_url, published_at, position, " +
  "source:newsrooms!newsroom_suggestions_source_newsroom_id_fkey(slug)";

export async function loadSuggestions(newsroomUuid: string): Promise<Suggestion[]> {
  const { data, error } = await supabase
    .from("newsroom_suggestions")
    .select(COLUMNS)
    .eq("newsroom_id", newsroomUuid)
    .order("position", { ascending: true });
  // Before the suggestions migration has run the table doesn't exist; show none.
  if (error) return [];
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    storySlug: r.story_slug,
    sourceName: r.source_name,
    sourceSlug: r.source?.slug ?? null,
    url: r.url,
    title: r.title,
    summary: r.summary ?? "",
    imageUrl: r.image_url,
    publishedAt: r.published_at,
    position: r.position,
  }));
}

/** Suggestions of one newsroom (by its uuid), with a reload function. */
export function useSuggestions(newsroomUuid: string | null) {
  const [items, setItems] = useState<Suggestion[]>([]);
  const reload = useCallback(async () => {
    if (!newsroomUuid) return setItems([]);
    setItems(await loadSuggestions(newsroomUuid));
  }, [newsroomUuid]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { items, setItems, reload };
}
