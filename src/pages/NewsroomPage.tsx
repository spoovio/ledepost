import { useParams, Link, useSearchParams } from "react-router-dom";
import { useFeedData, Story, cleanTitle, cleanText } from "@/hooks/useFeedData";
import { useSuggestions, type Suggestion } from "@/hooks/useSuggestions";
import { useUserData } from "@/hooks/useUserData";
import { useMustReads } from "@/hooks/useMustReads";
import { ArrowLeft, ExternalLink, Mail, HeartHandshake, Bookmark, Star, Share2, Search, X, Pin, MapPin } from "lucide-react";
import { SOCIAL_PLATFORMS, SocialIcon, isHttpsUrl, parseSocialLinks, type SocialLinks } from "@/lib/socialLinks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import SummaryDialog from "@/components/SummaryDialog";
import TranslatedText from "@/components/TranslatedText";
import { formatDate, cn, safeUrl, addUtm } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import { resizedImageUrl } from "@/lib/images";
import { shareStoryLink } from "@/lib/share";
import { matchesSearch } from "@/lib/search";

interface UpdateRow {
  id: string;
  title: string;
  body: string;
  link_url: string | null;
  created_at: string;
}

const byNewest = (a: Story, b: Story) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();

type Tab = "stories" | "updates" | "suggestions";
const TABS: Tab[] = ["stories", "updates", "suggestions"];
const TAB_NOUN: Record<Tab, string> = { stories: "stories", updates: "updates", suggestions: "suggestions" };

export default function NewsroomPage() {
  const { id } = useParams<{ id: string }>();
  const { newsrooms, stories } = useFeedData();
  const newsroom = newsrooms.find((n) => n.id === id);
  const userData = useUserData();
  const [openStory, setOpenStory] = useState<Story | null>(null);
  const bannerVisible = usePrototypeBanner();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => {
    const t = searchParams.get("tab") as Tab | null;
    return t && TABS.includes(t) ? t : "stories";
  });
  const [query, setQuery] = useState("");
  const newParam = searchParams.get("new");
  const newCount = newParam ? Math.max(0, parseInt(newParam, 10) || 0) : 0;
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [newsroomUuid, setNewsroomUuid] = useState<string | null>(null);
  const { items: suggestions } = useSuggestions(newsroomUuid);
  const [links, setLinks] = useState<{ newsletter: string | null; support: string | null; social: SocialLinks }>({
    newsletter: null,
    support: null,
    social: {},
  });

  const clearNewFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setQuery("");
    clearNewFilter();
  };

  useEffect(() => {
    if (!newsroom) return;
    // newsroom.id here is the slug; we need the uuid
    supabase
      .from("newsrooms")
      .select("id, newsletter_url, support_url, social_links")
      .eq("slug", newsroom.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setNewsroomUuid(data.id);
        setLinks({
          newsletter: data.newsletter_url && isHttpsUrl(data.newsletter_url) ? data.newsletter_url : null,
          support: data.support_url && isHttpsUrl(data.support_url) ? data.support_url : null,
          social: parseSocialLinks(data.social_links),
        });
        supabase
          .from("newsroom_updates")
          .select("id, title, body, link_url, created_at")
          .eq("newsroom_id", data.id)
          .order("created_at", { ascending: false })
          .then(({ data: u }) => setUpdates((u as UpdateRow[]) ?? []));
      });
  }, [newsroom]);

  const newsroomStories = useMemo(
    () => (newsroom ? stories.filter((s) => s.newsroomId === newsroom.id).sort(byNewest) : []),
    [stories, newsroom]
  );

  // Pinned by the newsroom, in the order they were pinned.
  const featuredStories = useMemo(
    () =>
      newsroomStories
        .filter((s) => s.featuredAt)
        .sort((a, b) => new Date(a.featuredAt!).getTime() - new Date(b.featuredAt!).getTime()),
    [newsroomStories]
  );

  const searching = query.trim().length > 0;

  const storyList = useMemo(() => {
    if (searching) return newsroomStories.filter((s) => matchesSearch(query, s.title, s.summary));
    if (newCount > 0) {
      return [...newsroomStories]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, newCount);
    }
    return newsroomStories.filter((s) => !s.featuredAt);
  }, [newsroomStories, searching, query, newCount]);

  const updateList = useMemo(() => {
    if (searching) return updates.filter((u) => matchesSearch(query, u.title, u.body));
    return newCount > 0 ? updates.slice(0, newCount) : updates;
  }, [updates, searching, query, newCount]);

  const suggestionList = useMemo(
    () =>
      searching
        ? suggestions.filter((x) => matchesSearch(query, x.title, x.summary, x.sourceName))
        : suggestions,
    [suggestions, searching, query]
  );

  const storiesBySlug = useMemo(() => new Map(stories.map((s) => [s.id, s])), [stories]);

  if (!newsroom) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Newsroom not found.
      </div>
    );
  }

  const isFollowing = userData.isFollowing(newsroom.id);
  const resultCount =
    tab === "stories" ? storyList.length : tab === "updates" ? updateList.length : suggestionList.length;
  const showFeatured = tab === "stories" && !searching && newCount === 0 && featuredStories.length > 0;

  return (
    <div className={cn("min-h-screen pb-20 max-w-lg lg:max-w-3xl mx-auto", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="p-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>

        <h1 className="font-heading font-bold text-xl">{newsroom.name}</h1>
        {newsroom.location && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
            <MapPin className="w-3 h-3" /> {newsroom.location}
          </p>
        )}

        <div className="grid grid-cols-2 lg:max-w-md gap-2 mt-4">
          <Button
            variant={isFollowing ? "secondary" : "default"}
            onClick={() => userData.toggleFollow(newsroom.id)}
            className="w-full"
          >
            {isFollowing ? "Following" : "Follow"}
          </Button>
          <Button variant="outline" className="w-full gap-1.5" asChild>
            <a href={safeUrl(newsroom.website)} target="_blank" rel="noopener noreferrer">
              Visit website <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Button>
          {links.newsletter && (
            <Button variant="outline" className="w-full gap-1.5" asChild>
              <a href={safeUrl(links.newsletter)} target="_blank" rel="noopener noreferrer">
                <Mail className="w-3.5 h-3.5" /> Newsletter
              </a>
            </Button>
          )}
          {links.support && (
            <Button variant="outline" className="w-full gap-1.5" asChild>
              <a href={safeUrl(links.support)} target="_blank" rel="noopener noreferrer">
                <HeartHandshake className="w-3.5 h-3.5" /> Support us
              </a>
            </Button>
          )}
        </div>

        {Object.keys(links.social).length > 0 && (
          <ul className="flex flex-wrap items-center gap-0.5 mt-3 -ml-2" aria-label={`${newsroom.name} on social media`}>
            {SOCIAL_PLATFORMS.filter((p) => links.social[p.key]).map((p) => (
              <li key={p.key}>
                <a
                  href={safeUrl(links.social[p.key])}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={p.label}
                  title={p.label}
                  className="flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <SocialIcon platform={p} className="w-4 h-4" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-4 mt-2 flex gap-2 border-b border-border">
        <button
          onClick={() => switchTab("stories")}
          className={`pb-2 px-1 text-xs uppercase tracking-wider ${
            tab === "stories" ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"
          }`}
        >
          Stories ({newsroomStories.length})
        </button>
        <button
          onClick={() => switchTab("updates")}
          className={`pb-2 px-1 text-xs uppercase tracking-wider ${
            tab === "updates" ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"
          }`}
        >
          Updates ({updates.length})
        </button>
        {(suggestions.length > 0 || tab === "suggestions") && (
          <button
            onClick={() => switchTab("suggestions")}
            className={`pb-2 px-1 text-xs uppercase tracking-wider ${
              tab === "suggestions" ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"
            }`}
          >
            Suggestions ({suggestions.length})
          </button>
        )}
      </div>

      {/* Search within this newsroom only */}
      <div className="px-4 mt-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${newsroom.name} ${TAB_NOUN[tab]}`}
            aria-label={`Search ${newsroom.name} ${TAB_NOUN[tab]}`}
            className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {searching && (
            <button
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {searching && (
          <p className="text-xs text-muted-foreground mt-2" aria-live="polite">
            {resultCount} {resultCount === 1 ? "result" : "results"} in {newsroom.name}
          </p>
        )}
      </div>

      {tab === "stories" ? (
        <div className="px-4 mt-4">
          {showFeatured && (
            <>
              <section aria-label="Featured stories">
                <h2 className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase text-primary mb-2">
                  <Pin className="w-3 h-3" /> Featured
                </h2>
                <div className="space-y-3">
                  {featuredStories.map((s) => (
                    <StoryRow key={s.id} story={s} featured badge={false} onOpen={() => setOpenStory(s)} />
                  ))}
                </div>
              </section>
              {storyList.length > 0 && (
                <h2 className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground mt-6 mb-2">
                  Latest
                </h2>
              )}
            </>
          )}
          <div className="space-y-3">
            {storyList.map((s) => (
              <StoryRow key={s.id} story={s} featured={!!s.featuredAt && searching} badge onOpen={() => setOpenStory(s)} />
            ))}
          </div>
          {storyList.length === 0 && !showFeatured && (
            <p className="text-sm text-muted-foreground">
              {searching ? "No stories match your search." : "No stories yet."}
            </p>
          )}
          {!searching && newCount > 0 && newsroomStories.length > newCount && (
            <button
              onClick={clearNewFilter}
              className="w-full text-center text-xs text-primary font-mono uppercase tracking-wider py-2"
            >
              See all stories ({newsroomStories.length})
            </button>
          )}
        </div>
      ) : tab === "suggestions" ? (
        <div className="px-4 mt-4">
          {!searching && suggestions.length > 0 && (
            <p className="text-xs text-muted-foreground mb-3">
              Stories by other newsrooms that {newsroom.name} recommends.
            </p>
          )}
          <div className="space-y-3">
            {suggestionList.map((x) => {
              const onLedepost = x.storySlug ? storiesBySlug.get(x.storySlug) : undefined;
              const source = { name: x.sourceName, slug: x.sourceSlug };
              return onLedepost ? (
                <StoryRow
                  key={x.id}
                  story={onLedepost}
                  featured={false}
                  badge={false}
                  source={source}
                  onOpen={() => setOpenStory(onLedepost)}
                />
              ) : (
                <SuggestionRow key={x.id} item={x} source={source} />
              );
            })}
          </div>
          {suggestionList.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {searching ? "No suggestions match your search." : "No suggestions yet."}
            </p>
          )}
        </div>
      ) : (
        <div className="px-4 mt-4 space-y-3">
          {updateList.map((u) => (
            <div key={u.id} className="p-4 rounded-lg bg-card border border-border">
              <h3 className="font-heading font-semibold text-sm mb-1">{u.title}</h3>
              <p className="text-sm mb-2">{u.body}</p>
              {u.link_url && (
                <a href={safeUrl(u.link_url)} target="_blank" rel="noreferrer" className="text-xs text-primary inline-flex items-center gap-1">
                  Open link <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <div className="text-xs text-muted-foreground mt-2">
                {formatDate(u.created_at)}
              </div>
            </div>
          ))}
          {!searching && newCount > 0 && updates.length > newCount && (
            <button
              onClick={clearNewFilter}
              className="w-full text-center text-xs text-primary font-mono uppercase tracking-wider py-2"
            >
              See all updates ({updates.length})
            </button>
          )}
          {updateList.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {searching ? "No updates match your search." : "No updates yet."}
            </p>
          )}
        </div>
      )}

      <SummaryDialog story={openStory} open={!!openStory} onOpenChange={(o) => !o && setOpenStory(null)} />
    </div>
  );
}

type Source = { name: string; slug: string | null };

/** "From <newsroom>", linking to its Ledepost page when it has one. */
function SourceLabel({ source }: { source: Source }) {
  const cls = "block font-mono text-[9px] tracking-[0.2em] uppercase text-muted-foreground mb-1 truncate";
  return source.slug ? (
    <Link to={`/newsroom/${source.slug}`} className={cn(cls, "hover:text-primary")}>
      From {source.name}
    </Link>
  ) : (
    <span className={cls}>From {source.name}</span>
  );
}

function StoryRow({
  story,
  featured,
  badge,
  source,
  onOpen,
}: {
  story: Story;
  featured: boolean;
  /** Show the "Featured" label on the card (not needed inside the Featured section). */
  badge: boolean;
  /** For suggestions: the newsroom that published the story. */
  source?: Source;
  onOpen: () => void;
}) {
  const userData = useUserData();
  const mustReads = useMustReads();
  const saved = userData.isBookmarked(story.id);
  const starred = mustReads.isMustRead(story.id);

  return (
    <article
      className={cn(
        "flex gap-3 p-3 rounded-lg bg-card border",
        featured ? "border-primary/50" : "border-border"
      )}
    >
      <StoryThumb src={story.featuredImage} onClick={onOpen} />
      <div className="min-w-0 flex-1 flex flex-col">
        {source && <SourceLabel source={source} />}
        {featured && badge && (
          <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.2em] uppercase text-primary mb-1">
            <Pin className="w-2.5 h-2.5" /> Featured
          </span>
        )}
        <h3
          onClick={onOpen}
          className="font-heading font-semibold text-sm leading-snug mb-1 cursor-pointer hover:text-primary transition-colors"
        >
          <TranslatedText text={story.title} />
        </h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
          <TranslatedText text={story.summary} />
        </p>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{formatDate(story.publishedAt)}</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => userData.toggleBookmark(story.id)}
              aria-label={saved ? "Remove from saved stories" : "Save story"}
              aria-pressed={saved}
              title={saved ? "Saved" : "Save"}
              className={cn("p-0.5 transition-colors", saved ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <Bookmark className={cn("w-4 h-4", saved && "fill-primary")} />
            </button>
            <button
              onClick={() => mustReads.toggle(story.id)}
              aria-label={starred ? "Remove from your Must-Read list" : "Add to your Must-Read list"}
              aria-pressed={starred}
              title={starred ? "In your Must-Read list" : "Add to your Must-Read list"}
              className={cn("p-0.5 transition-colors", starred ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <Star className={cn("w-4 h-4", starred && "fill-primary")} />
            </button>
            <button
              onClick={() => shareStoryLink(story.title, story.url)}
              aria-label="Share"
              title="Share"
              className="p-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button onClick={onOpen} className="hidden sm:inline text-xs text-primary whitespace-nowrap">
              Read more
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

/** A suggested story that isn't (or no longer is) on Ledepost: opens on the publisher's site. */
function SuggestionRow({ item, source }: { item: Suggestion; source: Source }) {
  const href = addUtm(item.url, "ledepost") || undefined;
  const title = cleanTitle(item.title);
  const open = () => href && window.open(href, "_blank", "noopener,noreferrer");
  return (
    <article className="flex gap-3 p-3 rounded-lg bg-card border border-border">
      <StoryThumb src={item.imageUrl ?? ""} onClick={open} />
      <div className="min-w-0 flex-1 flex flex-col">
        <SourceLabel source={source} />
        <h3 className="font-heading font-semibold text-sm leading-snug mb-1">
          <a href={href} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
            <TranslatedText text={title} />
          </a>
        </h3>
        {item.summary && (
          <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
            <TranslatedText text={cleanText(item.summary)} />
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{item.publishedAt ? formatDate(item.publishedAt) : ""}</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => shareStoryLink(title, item.url)}
              aria-label="Share"
              title="Share"
              className="p-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 text-xs text-primary whitespace-nowrap"
            >
              Read <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

function StoryThumb({ src, onClick }: { src: string; onClick: () => void }) {
  // 0 = resized copy, 1 = original, 2 = hide
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [src]);
  if (!src || !/^https?:\/\//i.test(src) || stage === 2) return null;
  return (
    <button onClick={onClick} className="shrink-0 self-start" tabIndex={-1} aria-hidden="true">
      <img
        src={stage === 0 ? resizedImageUrl(src, 240) : src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setStage((s) => s + 1)}
        className="w-20 h-20 sm:w-28 sm:h-20 object-cover bg-secondary rounded"
      />
    </button>
  );
}
