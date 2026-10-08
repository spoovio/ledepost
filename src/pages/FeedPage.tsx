import { useState, useMemo, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useIsDesktop } from "@/hooks/use-mobile";
import DesktopFeedPage from "./DesktopFeedPage";
import { useFeedData } from "@/hooks/useFeedData";
import SwipeUpHint from "@/components/SwipeUpHint";
import { useAuth } from "@/hooks/useAuth";
import StoryCard from "@/components/StoryCard";
import NotificationsBell from "@/components/NotificationsBell";

import { useUserData } from "@/hooks/useUserData";
import { useSortPreference } from "@/hooks/useSortPreference";
import { Filter } from "lucide-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { STORY_CATEGORIES, CATEGORY_LABELS, type StoryCategory } from "@/lib/categories";

export default function FeedPage() {
  const isDesktop = useIsDesktop();
  if (isDesktop === undefined) return null;
  if (isDesktop) return <DesktopFeedPage />;
  return <MobileFeedPage />;
}

function MobileFeedPage() {
  const userData = useUserData();
  const { user } = useAuth();
  const { stories, newsrooms, loading } = useFeedData();
  const [range, setRange] = useState<DateRange | undefined>();
  const [open, setOpen] = useState(false);
  const [followingOnly, setFollowingOnly] = useState(false);
  const [location, setLocation] = useState<string>("all");
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get("category");
  const initialCategory: StoryCategory | "all" =
    urlCategory && (STORY_CATEGORIES as readonly string[]).includes(urlCategory)
      ? (urlCategory as StoryCategory)
      : "all";
  const [category, setCategory] = useState<StoryCategory | "all">(initialCategory);
  const [sortMode, setSortMode] = useSortPreference();
  const [visibleCount, setVisibleCount] = useState(20);
  const [showPaywalled, setShowPaywalled] = useState(true);
  const feedContainerRef = useRef<HTMLDivElement>(null);

  // Keep state in sync when the URL ?category= changes (e.g. clicking a chip elsewhere)
  useEffect(() => {
    const next: StoryCategory | "all" =
      urlCategory && (STORY_CATEGORIES as readonly string[]).includes(urlCategory)
        ? (urlCategory as StoryCategory)
        : "all";
    setCategory(next);
    // Scroll feed to top when category changes via URL
    feedContainerRef.current?.scrollTo({ top: 0 });
  }, [urlCategory]);

  const updateCategory = (c: StoryCategory | "all") => {
    setCategory(c);
    const next = new URLSearchParams(searchParams);
    if (c === "all") next.delete("category");
    else next.set("category", c);
    setSearchParams(next, { replace: true });
  };

  const locations = useMemo(() => {
    const set = new Set<string>();
    newsrooms.forEach((n) => n.location && set.add(n.location));
    return Array.from(set).sort();
  }, [newsrooms]);

  const newsroomLocationById = useMemo(() => {
    const map = new Map<string, string>();
    newsrooms.forEach((n) => map.set(n.id, n.location));
    return map;
  }, [newsrooms]);

  const paywalledByNewsroomId = useMemo(() => {
    const map = new Map<string, boolean>();
    newsrooms.forEach((n) => map.set(n.id, n.isPaywalled));
    return map;
  }, [newsrooms]);

  // Snapshot of followed newsrooms used only when the "Following" filter is on.
  // Avoids reshuffling the feed every time the user follows/unfollows from a card.
  const followedSnapshot = useMemo(
    () => (followingOnly ? userData.followedNewsrooms : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [followingOnly]
  );

  const filtered = useMemo(() => {
    let base = stories;
    if (followingOnly) {
      const set = new Set(followedSnapshot);
      base = base.filter((s) => set.has(s.newsroomId));
    }
    if (location !== "all") {
      base = base.filter((s) => newsroomLocationById.get(s.newsroomId) === location);
    }
    if (category !== "all") {
      base = base.filter((s) => s.categories.includes(category));
    }
    if (!showPaywalled) {
      base = base.filter((s) => !paywalledByNewsroomId.get(s.newsroomId));
    }
    let dateFiltered = base;
    if (range?.from || range?.to) {
      const from = range?.from ? new Date(range.from).setHours(0, 0, 0, 0) : -Infinity;
      const to = range?.to
        ? new Date(range.to).setHours(23, 59, 59, 999)
        : Infinity;
      dateFiltered = base.filter((s) => {
        const t = new Date(s.publishedAt).getTime();
        return t >= from && t <= to;
      });
    }

    if (sortMode === "newest") {
      const sorted = [...dateFiltered].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      if (sorted.length > 1 && !sorted[0].featuredImage) {
        const swapIdx = sorted.findIndex((s) => !!s.featuredImage);
        if (swapIdx > 0) {
          const [withImg] = sorted.splice(swapIdx, 1);
          sorted.unshift(withImg);
        }
      }
      return sorted;
    }


    // Shuffle randomly (stable for this session)
    const shuffled = [...dateFiltered].sort(() => Math.random() - 0.5);

    // Enforce newsroom spacing: same newsroom only after MIN_GAP other stories
    const MIN_GAP = 3;
    const result: typeof shuffled = [];
    const pending = [...shuffled];
    while (pending.length > 0) {
      const recent = result.slice(-MIN_GAP).map((s) => s.newsroomId);
      const idx = pending.findIndex((s) => !recent.includes(s.newsroomId));
      const pickIdx = idx === -1 ? 0 : idx;
      result.push(pending.splice(pickIdx, 1)[0]);
    }
    // Ensure the first story shown has a featured image (avoid leading with placeholder)
    if (result.length > 1 && !result[0].featuredImage) {
      const swapIdx = result.findIndex((s) => !!s.featuredImage);
      if (swapIdx > 0) {
        const [withImg] = result.splice(swapIdx, 1);
        result.unshift(withImg);
      }
    }
    return result;
  }, [range, followingOnly, followedSnapshot, stories, sortMode, location, category, showPaywalled, paywalledByNewsroomId]);


  useEffect(() => {
    setVisibleCount(20);
  }, [range, followingOnly, sortMode, location, category, showPaywalled]);

  useEffect(() => {
    const el = feedContainerRef.current;
    if (!el || visibleCount >= filtered.length) return;
    const thresholdIndex = visibleCount - 6;
    if (thresholdIndex < 0) return;
    const threshold = thresholdIndex * el.clientHeight;
    let triggered = false;
    const handleScroll = () => {
      if (triggered) return;
      if (el.scrollTop >= threshold) {
        triggered = true;
        setVisibleCount((c) => c + 20);
      }
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => el.removeEventListener("scroll", handleScroll);
  }, [visibleCount, filtered.length]);


  return (
    <div className="relative">
      {/* Following toggle — mirrors date badge on the right of the featured image */}
      <div className="fixed top-[88px] right-3 z-30 bg-background/85 backdrop-blur-sm px-2.5 py-1 border border-border flex items-center gap-2 text-[10px] tracking-[0.2em]">
        <button
          onClick={() => setFollowingOnly(false)}
          className={cn(
            "transition-colors",
            !followingOnly ? "font-bold text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          ALL
        </button>
        <span className="text-muted-foreground">|</span>
        <button
          onClick={() => setFollowingOnly(true)}
          className={cn(
            "transition-colors",
            followingOnly ? "font-bold text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          FOLLOWING
        </button>
      </div>

      {/* Time filter + alerts */}
      <div className="fixed top-3 right-3 z-40 flex items-center gap-2">
        {user && (
          <NotificationsBell
            variant="desktop"
            className="h-9 w-9 bg-card/80 backdrop-blur-sm border border-border rounded-none flex items-center justify-center text-foreground"
          />
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              aria-label="Filter by time range"
              className="h-9 w-9 bg-card/80 backdrop-blur-sm border border-border rounded-none flex items-center justify-center"
            >
              <Filter className="w-4 h-4 text-foreground" />
            </button>
          </PopoverTrigger>

          <PopoverContent align="end" className="w-72 p-3">
            <div className="flex items-center justify-between mb-3">
              <Label htmlFor="paywall-toggle" className="text-sm cursor-pointer">
                Show paywalled stories
              </Label>
              <Switch
                id="paywall-toggle"
                checked={showPaywalled}
                onCheckedChange={setShowPaywalled}
                aria-label="Show paywalled stories"
              />
            </div>
            <Tabs defaultValue="category">
              <TabsList className="grid w-full grid-cols-3 mb-3">
                <TabsTrigger value="category">Category</TabsTrigger>
                <TabsTrigger value="location">Location</TabsTrigger>
                <TabsTrigger value="time">Time</TabsTrigger>
              </TabsList>

              <TabsContent value="category" className="mt-0">
                <div className="flex flex-col gap-1 max-h-72 overflow-y-auto">
                  <button
                    onClick={() => {
                      updateCategory("all");
                      setOpen(false);
                    }}
                    className={cn(
                      "text-left text-sm px-2 py-1.5 rounded hover:bg-accent",
                      category === "all" && "bg-accent text-accent-foreground font-medium"
                    )}
                  >
                    All categories
                  </button>
                  {STORY_CATEGORIES.filter((c) => stories.some((s) => s.categories.includes(c))).map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        updateCategory(c);
                        setOpen(false);
                      }}
                      className={cn(
                        "text-left text-sm px-2 py-1.5 rounded hover:bg-accent",
                        category === c && "bg-accent text-accent-foreground font-medium"
                      )}
                    >
                      {CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>
              </TabsContent>


              <TabsContent value="time" className="space-y-3 mt-0">
                <div className="space-y-1">
                  <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground px-2">Sort</div>
                  <div className="flex flex-col gap-1">
                    {([
                      { value: "newest", label: "Newest first" },
                      { value: "random", label: "Random" },
                    ] as const).map((s) => (
                      <button
                        key={s.value}
                        onClick={() => setSortMode(s.value)}
                        className={cn(
                          "text-left text-sm px-2 py-1.5 rounded hover:bg-accent",
                          sortMode === s.value && "bg-accent text-accent-foreground font-medium"
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border-t border-border pt-3 text-[10px] tracking-[0.2em] uppercase text-muted-foreground px-2">Time range</div>
                <div>
                  <Calendar
                    mode="range"
                    selected={range}
                    onSelect={setRange}
                    numberOfMonths={1}
                    disabled={(date) => date > new Date()}
                    className={cn("p-0 pointer-events-auto")}
                  />
                  {range?.from && (
                    <div className="text-xs text-muted-foreground mt-2 px-1">
                      {format(range.from, "dd MMM yyyy")}
                      {range.to ? ` – ${format(range.to, "dd MMM yyyy")}` : ""}
                    </div>
                  )}
                  <div className="flex gap-2 mt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setRange(undefined)}
                    >
                      Clear
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={!range?.from}
                      onClick={() => setOpen(false)}
                    >
                      Apply
                    </Button>
                  </div>
                </div>

              </TabsContent>

              <TabsContent value="location" className="mt-0">
                <div className="flex flex-col gap-1 max-h-72 overflow-y-auto">
                  <button
                    onClick={() => setLocation("all")}
                    className={cn(
                      "text-left text-sm px-2 py-1.5 rounded hover:bg-accent",
                      location === "all" && "bg-accent text-accent-foreground font-medium"
                    )}
                  >
                    All locations
                  </button>
                  {locations.map((loc) => (
                    <button
                      key={loc}
                      onClick={() => {
                        setLocation(loc);
                        setOpen(false);
                      }}
                      className={cn(
                        "text-left text-sm px-2 py-1.5 rounded hover:bg-accent",
                        location === loc && "bg-accent text-accent-foreground font-medium"
                      )}
                    >
                      {loc}
                    </button>
                  ))}
                  {locations.length === 0 && (
                    <p className="text-xs text-muted-foreground px-2 py-1.5">No locations available.</p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </PopoverContent>
        </Popover>
      </div>

      {/* Feed */}
      <div
        ref={feedContainerRef}
        data-feed-scroll
        className="h-[100dvh] overflow-y-scroll snap-y snap-mandatory scrollbar-hide overscroll-y-contain"
      >

        {loading ? (
          <div className="h-[100dvh] flex flex-col items-center justify-center gap-3 text-muted-foreground font-mono">
            <div className="flex gap-1.5">
              <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "0ms" }} />
              <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "150ms" }} />
              <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "300ms" }} />
            </div>
            <span className="text-[10px] tracking-[0.3em] uppercase">Loading feed</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="h-[100dvh] flex items-center justify-center text-muted-foreground">
            No stories in this time range.
          </div>
        ) : (
          <>
            {filtered.slice(0, visibleCount).map((story, i) => (
              <StoryCard
                key={story.id}
                story={story}
                priority={i < 2}
                isBookmarked={userData.isBookmarked(story.id)}
                isFollowing={userData.isFollowing(story.newsroomId)}
                onBookmark={() => userData.toggleBookmark(story.id)}
                onFollow={() => userData.toggleFollow(story.newsroomId)}
              />
            ))}
            {visibleCount < filtered.length && (
              <div className="h-[100dvh] flex flex-col items-center justify-center gap-3 text-muted-foreground font-mono">
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "300ms" }} />
                </div>
                <span className="text-[10px] tracking-[0.3em] uppercase">Loading more</span>
              </div>
            )}
          </>
        )}
      </div>
      <SwipeUpHint enabled={!user && !loading && filtered.length > 1} />
    </div>
  );
}
