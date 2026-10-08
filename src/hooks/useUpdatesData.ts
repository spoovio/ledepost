import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface NewsroomUpdate {
  id: string;
  newsroomId: string; // newsroom slug
  title: string;
  body: string;
  linkUrl: string | null;
  createdAt: string;
}

async function fetchAll(): Promise<NewsroomUpdate[]> {
  const [nrRes, upRes] = await Promise.all([
    supabase.from("newsrooms").select("id, slug"),
    supabase
      .from("newsroom_updates")
      .select("id, newsroom_id, title, body, link_url, created_at")
      .order("created_at", { ascending: false }),
  ]);
  const slugById = new Map((nrRes.data ?? []).map((n) => [n.id, n.slug]));
  return (upRes.data ?? [])
    .filter((u) => slugById.has(u.newsroom_id))
    .map((u) => ({
      id: u.id,
      newsroomId: slugById.get(u.newsroom_id)!,
      title: u.title ?? "",
      body: u.body ?? "",
      linkUrl: u.link_url ?? null,
      createdAt: u.created_at,
    }));
}

export function useUpdatesData() {
  const { data, isLoading } = useQuery({
    queryKey: ["newsroom-updates"],
    queryFn: fetchAll,
  });
  return { updates: data ?? [], loading: isLoading };
}
