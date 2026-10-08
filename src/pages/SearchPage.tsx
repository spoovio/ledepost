import { useState, useMemo } from "react";
import { Search, X } from "lucide-react";
import { useFeedData, Story } from "@/hooks/useFeedData";
import { useUpdatesData } from "@/hooks/useUpdatesData";
import { Link } from "react-router-dom";
import SummaryDialog from "@/components/SummaryDialog";
import TranslatedText from "@/components/TranslatedText";
import CategoryChips from "@/components/CategoryChips";
import { CATEGORY_LABELS, STORY_CATEGORIES, type StoryCategory } from "@/lib/categories";
import { formatDate, cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";

export default function SearchPage() {
  const { newsrooms, stories } = useFeedData();
  const { updates } = useUpdatesData();
  const [query, setQuery] = useState("");
  const [openStory, setOpenStory] = useState<Story | null>(null);
  const bannerVisible = usePrototypeBanner();

  const results = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return { matchedStories: [], matchedNewsrooms: [], matchedUpdates: [], matchedCategories: [] as StoryCategory[] };
    const matchedCategories = STORY_CATEGORIES.filter((c) =>
      CATEGORY_LABELS[c].toLowerCase().includes(q) || c.includes(q)
    );
    const categorySet = new Set<string>(matchedCategories);
    return {
      matchedStories: stories.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.categories.some((c) => categorySet.has(c))
      ),
      matchedNewsrooms: newsrooms.filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.location.toLowerCase().includes(q)
      ),
      matchedUpdates: updates.filter(
        (u) =>
          u.title.toLowerCase().includes(q) ||
          u.body.toLowerCase().includes(q)
      ),
      matchedCategories,
    };
  }, [query, stories, newsrooms, updates]);

  const hasQuery = query.trim().length > 0;
  const empty =
    hasQuery &&
    results.matchedStories.length === 0 &&
    results.matchedUpdates.length === 0 &&
    results.matchedNewsrooms.length === 0 &&
    results.matchedCategories.length === 0;

  return (
    <div className={cn("min-h-[100dvh] pb-24 px-4 bg-background max-w-lg mx-auto", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      {/* Header */}
      <div className="px-5 pt-6 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2">
          <span className="text-[10px] tracking-[0.25em] uppercase text-primary">
            [ SEARCH ]
          </span>
          <div className="flex-1 border-b border-dashed border-border/60" />
        </div>
      </div>

      {/* Search input — editorial style */}
      <div className="px-5 pt-8">
        <label className="block text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-2">
          Query
        </label>
        <div className="relative flex items-center border-b-2 border-foreground pb-2">
          <Search className="w-4 h-4 text-foreground/70 mr-3" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Stories, updates, newsrooms, categories…"
            className="flex-1 bg-transparent outline-none font-mono text-[18px] tracking-tight text-foreground placeholder:text-muted-foreground/50"
          />
          {hasQuery && (
            <button
              onClick={() => setQuery("")}
              aria-label="Clear"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="mt-2 text-[10px] tracking-[0.15em] uppercase text-muted-foreground">
          {hasQuery
            ? `${results.matchedNewsrooms.length} newsroom${
                results.matchedNewsrooms.length === 1 ? "" : "s"
              } · ${results.matchedStories.length} stor${
                results.matchedStories.length === 1 ? "y" : "ies"
              } · ${results.matchedUpdates.length} update${
                results.matchedUpdates.length === 1 ? "" : "s"
              }`
            : "Type to begin"}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
          Ledepost indexes titles and subtitles only — we don't fetch the full content of articles.
        </p>
      </div>

      {/* Results */}
      <div className="px-5 mt-8 space-y-8">
        {results.matchedCategories.length > 0 && (
          <section>
            <h2 className="text-[10px] tracking-[0.25em] uppercase text-primary mb-3">
              Categories
            </h2>
            <div className="flex flex-wrap gap-2">
              {results.matchedCategories.map((c) => (
                <Link
                  key={c}
                  to={`/?category=${encodeURIComponent(c)}`}
                  className="text-[11px] tracking-[0.15em] uppercase px-3 py-1.5 border border-primary/60 text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                >
                  {CATEGORY_LABELS[c]}
                </Link>
              ))}
            </div>
          </section>
        )}

        {results.matchedNewsrooms.length > 0 && (
          <section>
            <h2 className="text-[10px] tracking-[0.25em] uppercase text-primary mb-3">
              Newsrooms
            </h2>
            <ul className="divide-y divide-border/60 border-t border-b border-border/60">
              {results.matchedNewsrooms.map((n) => (
                <li key={n.id}>
                  <Link
                    to={`/newsroom/${n.id}`}
                    className="flex items-center justify-between py-3 group"
                  >
                    <span className="font-mono text-[14px] uppercase tracking-[0.1em] text-foreground group-hover:text-primary transition-colors">
                      {n.name}
                    </span>
                    <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                      View →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {results.matchedStories.length > 0 && (
          <section>
            <h2 className="text-[10px] tracking-[0.25em] uppercase text-primary mb-3">
              Stories
            </h2>
            <ul className="space-y-5">
              {results.matchedStories.map((s) => {
                const nr = newsrooms.find((n) => n.id === s.newsroomId)!;
                return (
                  <li
                    key={s.id}
                    className="border-t border-border/60 pt-4 cursor-pointer group"
                    onClick={() => setOpenStory(s)}
                  >
                    <div className="flex items-center gap-2 mb-2 text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                      <span className="text-primary">{nr.name}</span>
                      <span>·</span>
                      <span>{formatDate(s.publishedAt)}</span>
                    </div>
                    <h3 className="font-heading font-bold text-[16px] leading-snug text-foreground mb-2 group-hover:text-primary transition-colors">
                      <TranslatedText text={s.title} />
                    </h3>
                    <p className="text-[13px] text-foreground/70 leading-relaxed line-clamp-2 mb-2">
                      <TranslatedText text={s.summary} />
                    </p>
                    <CategoryChips categories={s.categories} size="xs" className="mb-2" />
                    <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.2em] uppercase text-primary">
                      Open summary →
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {results.matchedUpdates.length > 0 && (
          <section>
            <h2 className="text-[10px] tracking-[0.25em] uppercase text-primary mb-3">
              Updates
            </h2>
            <ul className="space-y-5">
              {results.matchedUpdates.map((u) => {
                const nr = newsrooms.find((n) => n.id === u.newsroomId);
                if (!nr) return null;
                const content = (
                  <>
                    <div className="flex items-center gap-2 mb-2 text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                      <span className="text-primary">{nr.name}</span>
                      <span>·</span>
                      <span>{formatDate(u.createdAt)}</span>
                    </div>
                    <h3 className="font-heading font-bold text-[16px] leading-snug text-foreground mb-2 group-hover:text-primary transition-colors">
                      {u.title}
                    </h3>
                    <p className="text-[13px] text-foreground/70 leading-relaxed line-clamp-2">
                      {u.body}
                    </p>
                  </>
                );
                return (
                  <li key={u.id} className="border-t border-border/60 pt-4 group">
                    {u.linkUrl ? (
                      <a href={u.linkUrl} target="_blank" rel="noreferrer" className="block">
                        {content}
                      </a>
                    ) : (
                      <Link to={`/newsroom/${nr.id}`} className="block">
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {empty && (
          <div className="text-center pt-16">
            <div className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground">
              No results
            </div>
            <div className="mt-2 font-mono text-foreground/60 text-sm">
              Try a different query.
            </div>
          </div>
        )}
      </div>

      <SummaryDialog
        story={openStory}
        open={!!openStory}
        onOpenChange={(o) => !o && setOpenStory(null)}
      />
    </div>
  );
}
