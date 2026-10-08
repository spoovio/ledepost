import { useMemo, useState, useEffect, useRef } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { Lock, Bookmark, UserPlus, UserCheck, LayoutGrid, Square, Globe, Loader2, CalendarIcon, ArrowUp, Share2 } from "lucide-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { useFeedData } from "@/hooks/useFeedData";
import { useUserData } from "@/hooks/useUserData";
import { useAuth } from "@/hooks/useAuth";
import { useSortPreference } from "@/hooks/useSortPreference";
import { STORY_CATEGORIES, CATEGORY_LABELS, type StoryCategory } from "@/lib/categories";
import { cn, formatDate, addUtm } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SummaryDialog from "@/components/SummaryDialog";
import NextUpdateCountdown from "@/components/NextUpdateCountdown";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import type { Story } from "@/hooks/useFeedData";
import { translate, getTranslationDisclaimer, AUTO_KEY, LANG_KEY } from "@/lib/translate";
import { toast } from "sonner";


const FEED_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "el", label: "Ελληνικά" },
  { value: "ar", label: "العربية" },
  { value: "zh", label: "中文" },
  { value: "pt", label: "Português" },
  { value: "ru", label: "Русский" },
];

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0][0]?.toUpperCase() ?? "?";
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default function DesktopFeedPage() {
  const { stories, newsrooms, loading } = useFeedData();
  const userData = useUserData();
  const [sortMode, setSortMode] = useSortPreference();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get("category");
  const initialCategory: StoryCategory | "all" =
    urlCategory && (STORY_CATEGORIES as readonly string[]).includes(urlCategory)
      ? (urlCategory as StoryCategory)
      : "all";
  const [category, setCategory] = useState<StoryCategory | "all">(initialCategory);
  const [followingOnly, setFollowingOnly] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>();
  const [rangeOpen, setRangeOpen] = useState(false);
  const [showPaywalled, setShowPaywalled] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "single">("grid");
  const [selected, setSelected] = useState<Story | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [autoTranslate, setAutoTranslate] = useState<boolean>(
    () => localStorage.getItem(AUTO_KEY) === "true"
  );
  const [targetLang, setTargetLang] = useState<string>(
    () => localStorage.getItem(LANG_KEY) || "en"
  );
  const handleToggleAutoTranslate = (v: boolean) => {
    if (v && !user) {
      toast("Sign in to translate stories", {
        action: { label: "Sign in", onClick: () => navigate("/auth") },
      });
      return;
    }
    setAutoTranslate(v);
    localStorage.setItem(AUTO_KEY, v ? "true" : "false");
    setTargetLang(localStorage.getItem(LANG_KEY) || "en");
  };
  const handleChangeLanguage = (v: string) => {
    setTargetLang(v);
    localStorage.setItem(LANG_KEY, v);
  };

  const bannerVisible = usePrototypeBanner();

  useEffect(() => {
    const next: StoryCategory | "all" =
      urlCategory && (STORY_CATEGORIES as readonly string[]).includes(urlCategory)
        ? (urlCategory as StoryCategory)
        : "all";
    setCategory(next);
  }, [urlCategory]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const updateCategory = (c: StoryCategory | "all") => {
    setCategory(c);
    const next = new URLSearchParams(searchParams);
    if (c === "all") next.delete("category");
    else next.set("category", c);
    setSearchParams(next, { replace: true });
  };

  const newsroomById = useMemo(() => {
    const map = new Map<string, (typeof newsrooms)[number]>();
    newsrooms.forEach((n) => map.set(n.id, n));
    return map;
  }, [newsrooms]);

  const followedNewsroomList = useMemo(
    () => newsrooms.filter((n) => userData.followedNewsrooms.includes(n.id)),
    [newsrooms, userData.followedNewsrooms]
  );

  const filtered = useMemo(() => {
    let base = stories;
    if (followingOnly) {
      const set = new Set(userData.followedNewsrooms);
      base = base.filter((s) => set.has(s.newsroomId));
    }
    if (category !== "all") {
      base = base.filter((s) => s.categories.includes(category));
    }
    if (!showPaywalled) {
      base = base.filter((s) => !newsroomById.get(s.newsroomId)?.isPaywalled);
    }
    if (range?.from || range?.to) {
      const from = range?.from ? new Date(range.from).setHours(0, 0, 0, 0) : -Infinity;
      const to = range?.to ? new Date(range.to).setHours(23, 59, 59, 999) : Infinity;
      base = base.filter((s) => {
        const t = new Date(s.publishedAt).getTime();
        return t >= from && t <= to;
      });
    }
    if (sortMode === "newest") {
      return [...base].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    }
    return [...base].sort(() => Math.random() - 0.5);
  }, [stories, followingOnly, userData.followedNewsrooms, category, showPaywalled, range, sortMode, newsroomById]);

  const PAGE_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [followingOnly, category, showPaywalled, range, sortMode]);
  const visibleStories = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMore = visibleCount < filtered.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + PAGE_SIZE, filtered.length));
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, filtered.length]);

  return (
    <div className={cn("min-h-[100dvh] bg-background", bannerVisible ? "pt-[88px]" : "pt-14")}>

      <div className="mx-auto max-w-[1400px] grid grid-cols-[220px_minmax(0,1fr)_260px] gap-8 px-6 py-6">
        {/* LEFT RAIL */}
        <aside className="sticky top-20 self-start h-fit space-y-6">
          <section>
            <h3 className="font-mono text-[10px] tracking-[0.25em] uppercase text-muted-foreground mb-3">Categories</h3>
            <ul className="space-y-1">
              <li>
                <button
                  onClick={() => updateCategory("all")}
                  className={cn(
                    "w-full text-left px-2 py-1.5 text-sm transition-colors hover:bg-muted-foreground/15",
                    category === "all" && "bg-muted-foreground/25 text-foreground font-medium"
                  )}
                >
                  All stories
                </button>
              </li>
              {STORY_CATEGORIES.filter((c) => stories.some((s) => s.categories.includes(c))).map((c) => (
                <li key={c}>
                  <button
                    onClick={() => updateCategory(c)}
                    className={cn(
                      "w-full text-left px-2 py-1.5 text-sm transition-colors hover:bg-muted-foreground/15",
                      category === c && "bg-muted-foreground/25 text-foreground font-medium"
                    )}
                  >
                    {CATEGORY_LABELS[c]}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="font-mono text-[10px] tracking-[0.25em] uppercase text-muted-foreground mb-3">View</h3>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] uppercase">
              <button
                onClick={() => setFollowingOnly(false)}
                className={cn("px-2 py-1 transition-colors", !followingOnly ? "text-foreground font-bold" : "text-muted-foreground hover:text-foreground")}
              >
                ALL
              </button>
              <span className="text-muted-foreground">|</span>
              <button
                onClick={() => setFollowingOnly(true)}
                className={cn("px-2 py-1 transition-colors", followingOnly ? "text-foreground font-bold" : "text-muted-foreground hover:text-foreground")}
              >
                FOLLOWING
              </button>
            </div>
          </section>

          <section className="pt-2 border-t border-border">
            <NextUpdateCountdown />
          </section>
        </aside>

        {/* CENTER — story grid */}
        <main>
          {user && followedNewsroomList.length > 0 && (
            <div className="mb-5 flex gap-3 overflow-x-auto pb-2">
              {followedNewsroomList.map((n) => (
                <Link
                  key={n.id}
                  to={`/newsroom/${n.id}`}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                  title={n.name}
                >
                  <div className="w-10 h-10 rounded-full border-2 border-primary/60 group-hover:border-primary flex items-center justify-center bg-secondary transition-colors">
                    <span className="font-mono text-[10px] font-bold tracking-wider text-foreground">
                      {getInitials(n.name)}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground max-w-[56px] truncate">
                    {n.name}
                  </span>
                </Link>
              ))}
            </div>
          )}
          <div className="flex items-baseline justify-between mb-6 border-b border-border pb-3">
            <h1 className="font-heading text-2xl font-semibold text-foreground">
              {category === "all" ? "Latest stories" : CATEGORY_LABELS[category as StoryCategory]}
            </h1>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  className={cn(
                    "p-1.5 transition-colors text-muted-foreground",
                    viewMode === "grid" && "bg-muted-foreground/25"
                  )}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode("single")}
                  aria-label="Single card view"
                  className={cn(
                    "p-1.5 transition-colors text-muted-foreground",
                    viewMode === "single" && "bg-muted-foreground/25"
                  )}
                >
                  <Square className="w-4 h-4" />
                </button>
              </div>
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                {filtered.length} {filtered.length === 1 ? "story" : "stories"}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground font-mono">
              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-[10px] tracking-[0.3em] uppercase">Loading feed</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-24 text-center text-muted-foreground">No stories match these filters.</p>
          ) : (
            <>
            <div className={cn("grid grid-cols-1 gap-6", viewMode === "grid" && "lg:grid-cols-2")}>
              {visibleStories.map((story) => {
                const nr = newsroomById.get(story.newsroomId);
                return (
                  <StoryGridCard
                    key={story.id}
                    story={story}
                    newsroomName={nr?.name ?? ""}
                    paywalled={!!nr?.isPaywalled}
                    isBookmarked={userData.isBookmarked(story.id)}
                    isFollowing={userData.isFollowing(story.newsroomId)}
                    onOpen={() => setSelected(story)}
                    onBookmark={() => userData.toggleBookmark(story.id)}
                    onFollow={() => userData.toggleFollow(story.newsroomId)}
                    autoTranslate={autoTranslate}
                    targetLang={targetLang}
                    isSignedIn={!!user}
                    onRequireSignIn={() =>
                      toast("Sign in to translate stories", {
                        action: { label: "Sign in", onClick: () => navigate("/auth") },
                      })
                    }
                  />
                );
              })}
            </div>
            {hasMore && (
              <div ref={sentinelRef} className="flex justify-center py-8 text-muted-foreground font-mono text-[10px] tracking-[0.3em] uppercase">
                Loading more…
              </div>
            )}
            </>

          )}
        </main>

        {/* RIGHT RAIL */}
        <aside className="sticky top-20 self-start h-fit space-y-6">
          <section>
            <h3 className="font-mono text-[10px] tracking-[0.25em] uppercase text-muted-foreground mb-3">Sort</h3>
            <div className="flex flex-col gap-1">
              {(["newest", "random"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSortMode(s)}
                  className={cn(
                    "text-left text-sm px-2 py-1.5 transition-colors hover:bg-muted-foreground/15",
                    sortMode === s && "bg-muted-foreground/25 text-foreground font-medium"
                  )}
                >
                  {s === "newest" ? "Newest first" : "Random"}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-mono text-[10px] tracking-[0.25em] uppercase text-muted-foreground mb-3">Time range</h3>
            <Button
              variant="outline"
              onClick={() => setRangeOpen(true)}
              className="w-full justify-start text-left font-normal text-sm h-auto py-2"
            >
              <CalendarIcon className="w-4 h-4 mr-2 shrink-0" />
              <span className="truncate">
                {range?.from
                  ? range.to
                    ? `${format(range.from, "dd MMM yyyy")} – ${format(range.to, "dd MMM yyyy")}`
                    : format(range.from, "dd MMM yyyy")
                  : "All time"}
              </span>
            </Button>
            {range?.from && (
              <button
                onClick={() => setRange(undefined)}
                className="mt-2 text-[11px] text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            )}
            <Dialog open={rangeOpen} onOpenChange={setRangeOpen}>

              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>Pick a date range</DialogTitle>
                </DialogHeader>
                <Calendar
                  mode="range"
                  selected={range}
                  onSelect={setRange}
                  numberOfMonths={1}
                  disabled={(date) => date > new Date()}
                  className={cn("p-0 pointer-events-auto")}
                />
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setRange(undefined)}
                  >
                    Clear
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={!range?.from}
                    onClick={() => setRangeOpen(false)}
                  >
                    Apply
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </section>


          <section>
            <div className="flex items-center justify-between">
              <Label htmlFor="paywall-desktop" className="text-sm cursor-pointer">
                Show paywalled
              </Label>
              <Switch
                id="paywall-desktop"
                checked={showPaywalled}
                onCheckedChange={setShowPaywalled}
                className="data-[state=checked]:bg-muted-foreground"
              />
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <Label htmlFor="autotranslate-desktop" className="text-sm cursor-pointer">
                Auto-translate
              </Label>
              <Switch
                id="autotranslate-desktop"
                checked={autoTranslate}
                onCheckedChange={handleToggleAutoTranslate}
                className="data-[state=checked]:bg-muted-foreground"
              />
            </div>
            <div className="mt-2">
              <Select value={targetLang} onValueChange={handleChangeLanguage}>
                <SelectTrigger className="w-full h-8 text-xs bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEED_LANGUAGES.map((lang) => (
                    <SelectItem key={lang.value} value={lang.value}>
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground leading-snug">
              Translate all stories to your selected language.
            </p>
          </section>

        </aside>
      </div>

      {showBackToTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-50 w-10 h-10 bg-card/90 backdrop-blur-sm border border-border rounded-full flex items-center justify-center shadow-sm hover:border-primary transition-colors"
        >
          <ArrowUp className="w-4 h-4 text-foreground" />
        </button>
      )}

      <SummaryDialog story={selected} open={!!selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  );
}

function StoryGridCard({
  story,
  newsroomName,
  paywalled,
  isBookmarked,
  isFollowing,
  onOpen,
  onBookmark,
  onFollow,
  autoTranslate,
  targetLang,
  isSignedIn,
  onRequireSignIn,
}: {
  story: Story;
  newsroomName: string;
  paywalled: boolean;
  isBookmarked: boolean;
  isFollowing: boolean;
  onOpen: () => void;
  onBookmark: () => void;
  onFollow: () => void;
  autoTranslate: boolean;
  targetLang: string;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
}) {
  const [imgSrc, setImgSrc] = useState(story.featuredImage);
  const [proxyAttempted, setProxyAttempted] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [translated, setTranslated] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatedTitle, setTranslatedTitle] = useState<string | null>(null);
  const [translatedSummary, setTranslatedSummary] = useState<string | null>(null);
  const [translatedLang, setTranslatedLang] = useState<string | null>(null);
  const [sourceLang, setSourceLang] = useState<string | null>(null);

  const dateStr = formatDate(story.publishedAt);

  const handleImgError = () => {
    if (!proxyAttempted && story.featuredImage) {
      setProxyAttempted(true);
      setImgSrc(`https://wsrv.nl/?url=${encodeURIComponent(story.featuredImage)}&output=jpg`);
      return;
    }
    setImageFailed(true);
  };

  const runTranslate = async (lang: string) => {
    setTranslating(true);
    try {
      const [t, s] = await Promise.all([
        translate(story.title, lang),
        translate(story.summary, lang),
      ]);
      setTranslatedTitle(t.text);
      setTranslatedSummary(s.text);
      setTranslatedLang(lang);
      setSourceLang(t.source || s.source || null);
      setTranslated(true);
    } catch {
      toast.error("Translation failed. Try again.");
    } finally {
      setTranslating(false);
    }
  };

  useEffect(() => {
    if (!autoTranslate || !isSignedIn) {
      setTranslated(false);
      return;
    }
    if (translatedTitle && translatedLang === targetLang) {
      setTranslated(true);
      return;
    }
    runTranslate(targetLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTranslate, isSignedIn, targetLang, story.id]);

  const handleToggleTranslate = () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (translated) {
      setTranslated(false);
      return;
    }
    if (translatedTitle && translatedSummary && translatedLang === targetLang) {
      setTranslated(true);
      return;
    }
    runTranslate(targetLang);
  };

  const displayTitle = translated && translatedTitle ? translatedTitle : story.title;
  const displaySummary = translated && translatedSummary ? translatedSummary : story.summary;

  return (
    <article className="group flex flex-col bg-card border border-border hover:border-primary/60 transition-colors">
      <button onClick={onOpen} className="relative aspect-[16/10] overflow-hidden bg-secondary text-left">
        {imgSrc && !imageFailed ? (
          <img
            src={imgSrc}
            alt={story.title}
            onError={handleImgError}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover grayscale-[15%] contrast-[1.05] group-hover:scale-[1.02] transition-transform duration-500"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[repeating-linear-gradient(45deg,hsl(var(--secondary)),hsl(var(--secondary))_10px,hsl(var(--muted))_10px,hsl(var(--muted))_20px)]">
            <span className="font-brand font-normal text-xs text-primary bg-background/85 px-2 py-1">
              Ledepost
            </span>
          </div>
        )}
        <div className="absolute top-2 left-2 bg-background/85 backdrop-blur-sm px-2 py-1 border border-border flex items-center">
          <span className="font-mono text-[9px] tracking-[0.2em] leading-none text-foreground">{dateStr}</span>
        </div>
      </button>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 mb-2">
          <Link
            to={`/newsroom/${story.newsroomId}`}
            className="font-mono text-[10px] tracking-[0.2em] uppercase text-primary hover:underline truncate"
          >
            {newsroomName}
          </Link>
          {paywalled && <Lock className="w-3 h-3 text-primary shrink-0" aria-label="Paywalled" />}
        </div>
        <h2
          onClick={onOpen}
          className="font-heading font-semibold text-[18px] leading-[1.2] text-foreground mb-2 cursor-pointer hover:text-primary transition-colors line-clamp-3"
        >
          {displayTitle}
        </h2>
        <p className="text-sm text-foreground/70 leading-snug line-clamp-3 mb-2">{displaySummary}</p>
        {translated && sourceLang && sourceLang.split("-")[0] !== targetLang.split("-")[0] && (
          <p className="text-[10px] tracking-[0.1em] text-muted-foreground/80 mb-2">
            {getTranslationDisclaimer(targetLang)}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between pt-3 border-t border-border/60">
          <button
            onClick={onOpen}
            className="font-mono text-[10px] tracking-[0.2em] uppercase text-primary hover:underline"
          >
            Open ▸
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={handleToggleTranslate}
              aria-label={translated ? "Show original" : "Translate"}
              disabled={translating}
              className={cn("transition-colors", translated ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              {translating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            </button>
            <button
              onClick={onFollow}
              aria-label={isFollowing ? "Unfollow" : "Follow"}
              className={cn("transition-colors", isFollowing ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </button>
            <button
              onClick={onBookmark}
              aria-label={isBookmarked ? "Unsave" : "Save"}
              className={cn("transition-colors", isBookmarked ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <Bookmark className={cn("w-4 h-4", isBookmarked && "fill-primary")} />
            </button>
            <button
              onClick={async () => {
                const url = addUtm(story.url, "ledepost");
                if (!url) { toast.error("No publisher link available"); return; }
                try {
                  if (navigator.share) {
                    await navigator.share({ title: story.title, url });
                  } else {
                    await navigator.clipboard.writeText(url);
                    toast.success("Publisher link copied");
                  }
                } catch (e) {
                  if ((e as DOMException)?.name !== "AbortError") {
                    try {
                      await navigator.clipboard.writeText(url);
                      toast.success("Publisher link copied");
                    } catch {
                      toast.error("Could not share link");
                    }
                  }
                }
              }}
              aria-label="Share"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
