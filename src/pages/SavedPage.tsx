import { useState, useMemo, useEffect } from "react";
import { Bookmark, Search, X, ArrowUpDown, Heart } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useUserData } from "@/hooks/useUserData";
import { useFeedData, Story } from "@/hooks/useFeedData";
import { useAuth } from "@/hooks/useAuth";
import SummaryDialog from "@/components/SummaryDialog";
import TranslatedText from "@/components/TranslatedText";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate, cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SortMode = "newest" | "oldest" | "newsroom" | "updated";
const SORT_STORAGE_KEY = "ledepost-saved-sort";
const TAB_STORAGE_KEY = "ledepost-saved-tab";
const SORT_LABEL: Record<SortMode, string> = {
  newest: "newest first",
  oldest: "oldest first",
  newsroom: "by newsroom",
  updated: "recently updated",
};

type TabMode = "stories" | "newsrooms";

export default function SavedPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const userData = useUserData();
  const { newsrooms, stories } = useFeedData();
  const [query, setQuery] = useState("");
  const [openStory, setOpenStory] = useState<Story | null>(null);
  const bannerVisible = usePrototypeBanner();
  const [tab, setTab] = useState<TabMode>(
    () => (localStorage.getItem(TAB_STORAGE_KEY) as TabMode) || "stories"
  );
  const updateTab = (v: TabMode) => {
    setTab(v);
    localStorage.setItem(TAB_STORAGE_KEY, v);
    setQuery("");
  };
  const [sortMode, setSortMode] = useState<SortMode>(
    () => (localStorage.getItem(SORT_STORAGE_KEY) as SortMode) || "newest"
  );
  const updateSort = (v: SortMode) => {
    setSortMode(v);
    localStorage.setItem(SORT_STORAGE_KEY, v);
  };

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth?redirect=/saved", { replace: true });
  }, [authLoading, user, navigate]);

  const saved = useMemo(() => {
    const list = stories.filter((s) => userData.isBookmarked(s.id));
    const nameOf = (s: Story) => newsrooms.find((n) => n.id === s.newsroomId)?.name ?? "";
    const ts = (d: string) => new Date(d).getTime();
    switch (sortMode) {
      case "oldest":
        return [...list].sort((a, b) => ts(a.publishedAt) - ts(b.publishedAt));
      case "newsroom":
        return [...list].sort(
          (a, b) => nameOf(a).localeCompare(nameOf(b)) || ts(b.publishedAt) - ts(a.publishedAt)
        );
      case "updated":
        return [...list].sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt));
      case "newest":
      default:
        return [...list].sort((a, b) => ts(b.publishedAt) - ts(a.publishedAt));
    }
  }, [stories, userData, sortMode, newsrooms]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return saved;
    return saved.filter((s) => {
      const nr = newsrooms.find((n) => n.id === s.newsroomId);
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        (nr?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [saved, query, newsrooms]);

  const followed = useMemo(
    () =>
      newsrooms
        .filter((n) => userData.isFollowing(n.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [newsrooms, userData]
  );

  const filteredFollowed = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return followed;
    return followed.filter((n) => n.name.toLowerCase().includes(q));
  }, [followed, query]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const isStories = tab === "stories";

  return (
    <div className={cn("min-h-[100dvh] pb-24 px-4 bg-background max-w-lg mx-auto", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      {/* Header */}
      <div className="px-5 pt-6 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2">
          <span className="text-[10px] tracking-[0.25em] uppercase text-primary">
            [ {isStories ? "SAVED FOR LATER" : "FOLLOWED NEWSROOMS"} ]
          </span>
          <div className="flex-1 border-b border-dashed border-border/60" />
          {isStories ? (
            <Bookmark className="w-4 h-4 text-primary" />
          ) : (
            <Heart className="w-4 h-4 text-primary" />
          )}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {isStories ? (
            <>
              {saved.length} {saved.length === 1 ? "story" : "stories"} saved · {SORT_LABEL[sortMode]}
            </>
          ) : (
            <>
              {followed.length} {followed.length === 1 ? "newsroom" : "newsrooms"} followed
            </>
          )}
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => updateTab(v as TabMode)} className="w-full">
        <div className="px-5 pt-4" data-no-swipe-nav>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="stories" className="gap-1.5">
              <Bookmark className="w-3.5 h-3.5" /> Stories
            </TabsTrigger>
            <TabsTrigger value="newsrooms" className="gap-1.5">
              <Heart className="w-3.5 h-3.5" /> Newsrooms
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="stories" className="mt-0">
          {/* Sort */}
          <div className="px-5 pt-5 flex items-center gap-3" data-no-swipe-nav>
            <div className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
              <ArrowUpDown className="w-3.5 h-3.5" /> Sort
            </div>
            <Select value={sortMode} onValueChange={(v) => updateSort(v as SortMode)}>
              <SelectTrigger className="h-8 text-xs bg-secondary border-border w-44" aria-label="Sort saved stories">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="newsroom">Newsroom (A–Z)</SelectItem>
                <SelectItem value="updated">Recently updated</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Search */}
          <div className="px-5 pt-6">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-2">
              Filter
            </label>
            <div className="relative flex items-center border-b-2 border-foreground pb-2">
              <Search className="w-4 h-4 text-foreground/70 mr-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Keyword or newsroom…"
                className="flex-1 bg-transparent outline-none font-mono text-[16px] tracking-tight text-foreground placeholder:text-muted-foreground/50"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="px-5 mt-6">
            {saved.length === 0 ? (
              <div className="text-center pt-16">
                <Bookmark className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <div className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground">
                  Nothing saved yet
                </div>
                <p className="mt-2 text-sm text-foreground/60">
                  Tap the bookmark icon on a story to save it for later.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center pt-16">
                <div className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground">No matches</div>
                <p className="mt-2 font-mono text-foreground/60 text-sm">Try a different keyword.</p>
              </div>
            ) : (
              <ul className="space-y-5">
                {filtered.map((s) => {
                  const nr = newsrooms.find((n) => n.id === s.newsroomId);
                  return (
                    <li key={s.id} className="relative border-t border-border/60 pt-4 group">
                      <button onClick={() => setOpenStory(s)} className="w-full text-left pr-8">
                        <div className="flex items-center gap-2 mb-2 text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                          <span className="text-primary">{nr?.name ?? "Unknown"}</span>
                          <span>·</span>
                          <span>{formatDate(s.publishedAt)}</span>
                        </div>
                        <h3 className="font-mono font-bold text-[16px] leading-snug text-foreground mb-2 group-hover:text-primary transition-colors">
                          <TranslatedText text={s.title} />
                        </h3>
                        <p className="text-[13px] text-foreground/70 leading-relaxed line-clamp-2 mb-2">
                          <TranslatedText text={s.summary} />
                        </p>
                        <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.2em] uppercase text-primary">
                          Resume reading →
                        </span>
                      </button>
                      <button
                        onClick={() => userData.toggleBookmark(s.id)}
                        aria-label="Remove from saved"
                        className="absolute top-4 right-0 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-secondary transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="newsrooms" className="mt-0">
          {/* Search */}
          <div className="px-5 pt-6">
            <label className="block text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-2">
              Filter
            </label>
            <div className="relative flex items-center border-b-2 border-foreground pb-2">
              <Search className="w-4 h-4 text-foreground/70 mr-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Newsroom name…"
                className="flex-1 bg-transparent outline-none font-mono text-[16px] tracking-tight text-foreground placeholder:text-muted-foreground/50"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="px-5 mt-6">
            {followed.length === 0 ? (
              <div className="text-center pt-16">
                <Heart className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <div className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground">
                  Not following any newsrooms yet
                </div>
                <p className="mt-2 text-sm text-foreground/60">
                  Tap follow on a newsroom to add it here.
                </p>
              </div>
            ) : filteredFollowed.length === 0 ? (
              <div className="text-center pt-16">
                <div className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground">No matches</div>
                <p className="mt-2 font-mono text-foreground/60 text-sm">Try a different keyword.</p>
              </div>
            ) : (
              <ul className="space-y-5">
                {filteredFollowed.map((n) => {
                  const count = stories.filter((s) => s.newsroomId === n.id).length;
                  return (
                    <li key={n.id} className="relative border-t border-border/60 pt-4 group">
                      <Link to={`/newsroom/${n.id}`} className="block w-full text-left pr-24">
                        <div className="flex items-center gap-2 mb-2 text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                          <span className="text-primary">FOLLOWING</span>
                          <span>·</span>
                          <span>
                            {count} {count === 1 ? "story" : "stories"}
                          </span>
                        </div>
                        <h3 className="font-mono font-bold text-[16px] leading-snug text-foreground mb-2 group-hover:text-primary transition-colors">
                          {n.name}
                        </h3>
                        {n.description && (
                          <p className="text-[13px] text-foreground/70 leading-relaxed line-clamp-2 mb-2">
                            {n.description}
                          </p>
                        )}
                        <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.2em] uppercase text-primary">
                          View newsroom →
                        </span>
                      </Link>
                      <button
                        onClick={() => userData.toggleFollow(n.id)}
                        aria-label="Unfollow"
                        className="absolute top-4 right-0 text-[10px] tracking-[0.2em] uppercase px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
                      >
                        Unfollow
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <SummaryDialog story={openStory} open={!!openStory} onOpenChange={(o) => !o && setOpenStory(null)} />
    </div>
  );
}
