import { useParams, Link, useSearchParams } from "react-router-dom";
import { useFeedData, Story } from "@/hooks/useFeedData";
import { useUserData } from "@/hooks/useUserData";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import SummaryDialog from "@/components/SummaryDialog";
import TranslatedText from "@/components/TranslatedText";
import CategoryChips from "@/components/CategoryChips";
import { formatDate, cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";

interface UpdateRow {
  id: string;
  title: string;
  body: string;
  link_url: string | null;
  created_at: string;
}

export default function NewsroomPage() {
  const { id } = useParams<{ id: string }>();
  const { newsrooms, stories } = useFeedData();
  const newsroom = newsrooms.find((n) => n.id === id);
  const userData = useUserData();
  const [openStory, setOpenStory] = useState<Story | null>(null);
  const bannerVisible = usePrototypeBanner();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"stories" | "updates">(
    searchParams.get("tab") === "updates" ? "updates" : "stories"
  );
  const newParam = searchParams.get("new");
  const newCount = newParam ? Math.max(0, parseInt(newParam, 10) || 0) : 0;
  const [updates, setUpdates] = useState<UpdateRow[]>([]);

  const clearNewFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (!newsroom) return;
    // newsroom.id here is the slug; we need the uuid
    supabase
      .from("newsrooms")
      .select("id")
      .eq("slug", newsroom.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        supabase
          .from("newsroom_updates")
          .select("id, title, body, link_url, created_at")
          .eq("newsroom_id", data.id)
          .order("created_at", { ascending: false })
          .then(({ data: u }) => setUpdates((u as UpdateRow[]) ?? []));
      });
  }, [newsroom]);

  if (!newsroom) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Newsroom not found.
      </div>
    );
  }

  const newsroomStories = stories.filter((s) => s.newsroomId === newsroom.id);
  const isFollowing = userData.isFollowing(newsroom.id);

  return (
    <div className={cn("min-h-screen pb-20 max-w-lg mx-auto", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="p-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>

        <h1 className="font-heading font-bold text-xl mb-4">{newsroom.name}</h1>

        <div className="flex gap-2">
          <Button
            variant={isFollowing ? "secondary" : "default"}
            onClick={() => userData.toggleFollow(newsroom.id)}
            className="flex-1"
          >
            {isFollowing ? "Following" : "Follow"}
          </Button>
          <a href={newsroom.website} target="_blank" rel="noopener noreferrer" className="flex-1">
            <Button variant="outline" className="w-full gap-1.5">
              Visit website <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </a>
        </div>
      </div>

      <div className="px-4 mt-2 flex gap-2 border-b border-border">
        <button
          onClick={() => { setTab("stories"); clearNewFilter(); }}
          className={`pb-2 px-1 text-xs uppercase tracking-wider ${
            tab === "stories" ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"
          }`}
        >
          Stories ({newsroomStories.length})
        </button>
        <button
          onClick={() => { setTab("updates"); clearNewFilter(); }}
          className={`pb-2 px-1 text-xs uppercase tracking-wider ${
            tab === "updates" ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"
          }`}
        >
          Updates ({updates.length})
        </button>
      </div>

      {tab === "stories" ? (
        <div className="px-4 mt-4 space-y-3">
          {(newCount > 0
            ? [...newsroomStories].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, newCount)
            : newsroomStories
          ).map((s) => (
            <div key={s.id} className="p-4 rounded-lg bg-card border border-border">
              <h3 className="font-heading font-semibold text-sm mb-1"><TranslatedText text={s.title} /></h3>
              <p className="text-xs text-muted-foreground line-clamp-2 mb-2"><TranslatedText text={s.summary} /></p>
              <CategoryChips categories={s.categories} size="xs" className="mb-2" />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {formatDate(s.publishedAt)}
                </span>
                <button onClick={() => setOpenStory(s)} className="text-xs text-primary">Read more</button>
              </div>
            </div>
          ))}
          {newCount > 0 && newsroomStories.length > newCount && (
            <button
              onClick={clearNewFilter}
              className="w-full text-center text-xs text-primary font-mono uppercase tracking-wider py-2"
            >
              See all stories ({newsroomStories.length})
            </button>
          )}
        </div>
      ) : (
        <div className="px-4 mt-4 space-y-3">
          {(newCount > 0 ? updates.slice(0, newCount) : updates).map((u) => (
            <div key={u.id} className="p-4 rounded-lg bg-card border border-border">
              <h3 className="font-heading font-semibold text-sm mb-1">{u.title}</h3>
              <p className="text-sm mb-2">{u.body}</p>
              {u.link_url && (
                <a href={u.link_url} target="_blank" rel="noreferrer" className="text-xs text-primary inline-flex items-center gap-1">
                  Open link <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <div className="text-xs text-muted-foreground mt-2">
                {formatDate(u.created_at)}
              </div>
            </div>
          ))}
          {newCount > 0 && updates.length > newCount && (
            <button
              onClick={clearNewFilter}
              className="w-full text-center text-xs text-primary font-mono uppercase tracking-wider py-2"
            >
              See all updates ({updates.length})
            </button>
          )}
          {updates.length === 0 && (
            <p className="text-sm text-muted-foreground">No updates yet.</p>
          )}
        </div>
      )}

      <SummaryDialog story={openStory} open={!!openStory} onOpenChange={(o) => !o && setOpenStory(null)} />
    </div>
  );
}
