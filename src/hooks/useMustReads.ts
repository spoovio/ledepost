import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface MustRead {
  id: string;
  story_slug: string;
  title: string;
  url: string;
  image_url: string | null;
  summary: string | null;
  published_at: string | null;
  newsroom_slug: string | null;
  newsroom_name: string | null;
  note: string | null;
  position: number;
}

export const MUST_READ_COLUMNS =
  "id, story_slug, title, url, image_url, summary, published_at, newsroom_slug, newsroom_name, note, position";

export const MUST_READ_NOTE_MAX = 280;

/** The signed-in reader's own Must-Read list, plus helpers to change it. */
export function useMustReads() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const key = ["must-reads", user?.id];

  const { data: items = [], isLoading } = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async (): Promise<MustRead[]> => {
      const { data, error } = await supabase
        .from("must_reads")
        .select(MUST_READ_COLUMNS)
        .eq("user_id", user!.id)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data as MustRead[]) ?? [];
    },
  });

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["must-reads"] }), [qc]);

  const isMustRead = useCallback((slug: string) => items.some((m) => m.story_slug === slug), [items]);

  const toggle = useCallback(
    async (slug: string) => {
      if (!user) {
        toast.info("Sign in to build your Must-Read list");
        const here = window.location.pathname + window.location.search;
        navigate(`/auth?redirect=${encodeURIComponent(here)}`);
        return;
      }
      const existing = items.find((m) => m.story_slug === slug);
      const { error } = existing
        ? await supabase.from("must_reads").delete().eq("id", existing.id)
        : await supabase.from("must_reads").insert({ user_id: user.id, story_slug: slug });
      if (error) {
        toast.error(error.message.includes("50 stories") ? "Your Must-Read list can hold up to 50 stories" : "Could not update your Must-Read list");
        return;
      }
      toast.success(existing ? "Removed from your Must-Read list" : "Added to your Must-Read list");
      refresh();
    },
    [user, items, navigate, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("must_reads").delete().eq("id", id);
      if (error) return toast.error("Could not remove the story");
      refresh();
    },
    [refresh],
  );

  const saveNote = useCallback(
    async (id: string, note: string) => {
      const trimmed = note.trim().slice(0, MUST_READ_NOTE_MAX);
      const { error } = await supabase.from("must_reads").update({ note: trimmed || null }).eq("id", id);
      if (error) return toast.error("Could not save your note");
      toast.success("Note saved");
      refresh();
    },
    [refresh],
  );

  /** Swap a story with its neighbour (direction -1 = up, 1 = down). */
  const move = useCallback(
    async (id: string, direction: -1 | 1) => {
      const i = items.findIndex((m) => m.id === id);
      const j = i + direction;
      if (i < 0 || j < 0 || j >= items.length) return;
      const a = items[i];
      const b = items[j];
      // Optimistic reorder so the list doesn't jump.
      const next = [...items];
      next[i] = { ...b, position: a.position };
      next[j] = { ...a, position: b.position };
      qc.setQueryData(key, next);
      const [r1, r2] = await Promise.all([
        supabase.from("must_reads").update({ position: b.position }).eq("id", a.id),
        supabase.from("must_reads").update({ position: a.position }).eq("id", b.id),
      ]);
      if (r1.error || r2.error) toast.error("Could not reorder");
      refresh();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, qc, refresh, user?.id],
  );

  return { items, isLoading, isMustRead, toggle, remove, saveNote, move };
}
