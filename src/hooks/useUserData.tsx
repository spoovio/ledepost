import { createContext, useState, useCallback, useEffect, useRef, useContext, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface UserData {
  likedStories: string[];
  bookmarkedStories: string[];
  followedNewsrooms: string[];
}

const STORAGE_KEY = "investigator-user-data";
const EMPTY: UserData = { likedStories: [], bookmarkedStories: [], followedNewsrooms: [] };
const UserDataContext = createContext<{
  likedStories: string[];
  bookmarkedStories: string[];
  followedNewsrooms: string[];
  toggleLike: (id: string) => void;
  toggleBookmark: (id: string) => Promise<void>;
  toggleFollow: (id: string) => Promise<void>;
  isLiked: (id: string) => boolean;
  isBookmarked: (id: string) => boolean;
  isFollowing: (id: string) => boolean;
} | null>(null);

const getInitial = (): UserData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch {}
  return EMPTY;
};

export function UserDataProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<UserData>(getInitial);
  const lastUserId = useRef<string | null>(null);
  const dataRef = useRef<UserData>(getInitial());

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const loadRemoteState = useCallback(async (userId: string) => {
    const [followsRes, bookmarksRes] = await Promise.all([
      supabase.from("user_follows").select("newsroom_slug").eq("user_id", userId),
      supabase.from("user_bookmarks").select("story_slug").eq("user_id", userId),
    ]);

    if (followsRes.error || bookmarksRes.error) {
      toast.error("Could not load your follows and bookmarks.");
      return;
    }

    setData({
      likedStories: [],
      followedNewsrooms: (followsRes.data ?? []).map((r) => r.newsroom_slug),
      bookmarkedStories: (bookmarksRes.data ?? []).map((r) => r.story_slug),
    });
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const requireAuth = useCallback(() => {
    if (user) return true;
    toast.info("Sign in to continue");
    const here = window.location.pathname + window.location.search;
    navigate(`/auth?redirect=${encodeURIComponent(here)}`);
    return false;
  }, [user, navigate]);

  // Persist locally ONLY for guests. Signed-in state must come from the server
  // so that different browsers stay in sync and stale data doesn't leak across
  // sessions or users on the same device.
  useEffect(() => {
    if (user) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, user]);

  // Sync state with auth changes:
  // - Sign in  → fetch server state and replace local state
  // - Sign out → clear bookmarks/follows from state and localStorage
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      // Just signed out (or never signed in). If we previously had a user,
      // wipe everything so the previous account's data doesn't linger.
      if (lastUserId.current) {
        lastUserId.current = null;
        localStorage.removeItem(STORAGE_KEY);
        setData(EMPTY);
      }
      return;
    }

    // Same user already loaded → nothing to do
    if (lastUserId.current === user.id) return;
    lastUserId.current = user.id;

    let cancelled = false;
    loadRemoteState(user.id).catch(() => {
      if (!cancelled) toast.error("Could not sync your saved items.");
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, loadRemoteState]);

  const toggleLike = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      likedStories: d.likedStories.includes(id)
        ? d.likedStories.filter((s) => s !== id)
        : [...d.likedStories, id],
    }));
  }, []);

  const toggleBookmark = useCallback(
    async (id: string) => {
      if (!requireAuth()) return;
      if (!user) return;

      const has = dataRef.current.bookmarkedStories.includes(id);
      setData((d) => ({
        ...d,
        bookmarkedStories: has ? d.bookmarkedStories.filter((s) => s !== id) : [...d.bookmarkedStories, id],
      }));

      const { error } = has
        ? await supabase.from("user_bookmarks").delete().eq("user_id", user.id).eq("story_slug", id)
        : await supabase.from("user_bookmarks").insert({ user_id: user.id, story_slug: id });

      if (error) {
        setData((d) => ({
          ...d,
          bookmarkedStories: has ? [...d.bookmarkedStories, id] : d.bookmarkedStories.filter((s) => s !== id),
        }));
        toast.error("Could not update bookmark.");
      }
    },
    [user, requireAuth]
  );

  const toggleFollow = useCallback(
    async (id: string) => {
      if (!requireAuth()) return;
      if (!user) return;

      const has = dataRef.current.followedNewsrooms.includes(id);
      setData((d) => ({
        ...d,
        followedNewsrooms: has ? d.followedNewsrooms.filter((s) => s !== id) : [...d.followedNewsrooms, id],
      }));

      const { error } = has
        ? await supabase.from("user_follows").delete().eq("user_id", user.id).eq("newsroom_slug", id)
        : await supabase.from("user_follows").insert({ user_id: user.id, newsroom_slug: id });

      if (error) {
        setData((d) => ({
          ...d,
          followedNewsrooms: has ? [...d.followedNewsrooms, id] : d.followedNewsrooms.filter((s) => s !== id),
        }));
        toast.error("Could not update follow.");
        return;
      }

    },
    [user, requireAuth]
  );


  return (
    <UserDataContext.Provider
      value={{
        ...data,
        toggleLike,
        toggleBookmark,
        toggleFollow,
        isLiked: (id: string) => data.likedStories.includes(id),
        isBookmarked: (id: string) => data.bookmarkedStories.includes(id),
        isFollowing: (id: string) => data.followedNewsrooms.includes(id),
      }}
    >
      {children}
    </UserDataContext.Provider>
  );
}

export function useUserData() {
  const context = useContext(UserDataContext);
  if (!context) {
    throw new Error("useUserData must be used within UserDataProvider");
  }
  return context;
}
