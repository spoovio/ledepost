import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface NotificationItem {
  id: string;
  newsroom_id: string;
  story_count: number;
  created_at: string;
  read_at: string | null;
  kind: "story" | "update" | "ownership" | "domain_change";
  newsroom: { name: string; slug: string } | null;
}

export function useNotifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("id, newsroom_id, story_count, created_at, read_at, kind, newsrooms(name, slug)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    setItems(
      (data ?? []).map((r: {
        id: string;
        newsroom_id: string;
        story_count: number;
        created_at: string;
        read_at: string | null;
        kind: string;
        newsrooms: { name: string; slug: string } | { name: string; slug: string }[] | null;
      }) => ({
        id: r.id,
        newsroom_id: r.newsroom_id,
        story_count: r.story_count,
        created_at: r.created_at,
        read_at: r.read_at,
        kind: (["update", "ownership", "domain_change"].includes(r.kind) ? r.kind : "story") as
          | "story"
          | "update"
          | "ownership"
          | "domain_change",
        newsroom: Array.isArray(r.newsrooms) ? r.newsrooms[0] ?? null : r.newsrooms,
      }))
    );
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const updated = payload.new as { id: string; read_at: string | null };
          setItems((prev) =>
            prev.map((i) => (i.id === updated.id ? { ...i, read_at: updated.read_at } : i))
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, load]);

  const unreadCount = items.filter((i) => !i.read_at).length;

  const markAllRead = useCallback(async () => {
    if (!user) return;
    const unread = items.filter((i) => !i.read_at).map((i) => i.id);
    if (unread.length === 0) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.read_at ? i : { ...i, read_at: now })));
    await supabase.from("notifications").update({ read_at: now }).in("id", unread);
  }, [user, items]);

  const markOneRead = useCallback(async (id: string) => {
    if (!user) return;
    const target = items.find((i) => i.id === id);
    if (!target || target.read_at) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read_at: now } : i)));
    await supabase.from("notifications").update({ read_at: now }).eq("id", id);
  }, [user, items]);

  const clearAll = useCallback(async () => {
    if (!user || items.length === 0) return;
    const ids = items.map((i) => i.id);
    setItems([]);
    await supabase.from("notifications").delete().in("id", ids);
  }, [user, items]);

  return { items, unreadCount, loading, markAllRead, markOneRead, clearAll, refresh: load };
}
