import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Languages, Pencil, Share2, Star, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import { cleanText, cleanTitle } from "@/hooks/useFeedData";
import { MUST_READ_COLUMNS, type MustRead } from "@/hooks/useMustReads";
import { Button } from "@/components/ui/button";
import { shareProfileLink } from "@/components/PublicProfileSettings";
import { addUtm, cn, formatDate } from "@/lib/utils";
import type { PublicProfile } from "@/lib/publicProfile";
import { resizedImageUrl } from "@/lib/images";

type State =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; profile: PublicProfile; items: MustRead[] };

export default function PublicProfilePage() {
  const { username = "" } = useParams<{ username: string }>();
  const { user } = useAuth();
  const bannerVisible = usePrototypeBanner();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    (async () => {
      const { data: profile } = await supabase
        .from("public_profiles")
        .select("user_id, username, display_name, bio, is_public")
        .eq("username", username.toLowerCase())
        .maybeSingle();
      if (cancelled) return;
      if (!profile) return setState({ status: "missing" });
      const { data: items } = await supabase
        .from("must_reads")
        .select(MUST_READ_COLUMNS)
        .eq("user_id", profile.user_id)
        .order("position", { ascending: true });
      if (cancelled) return;
      setState({ status: "ready", profile, items: (items as MustRead[]) ?? [] });
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  useEffect(() => {
    if (state.status === "ready") document.title = `${state.profile.display_name}'s Must-Read list · Ledepost`;
    return () => {
      document.title = "Ledepost";
    };
  }, [state]);

  const shell = cn("min-h-screen pb-24 max-w-2xl mx-auto px-4", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14");

  if (state.status === "loading") {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  if (state.status === "missing") {
    return (
      <div className={shell}>
        <div className="pt-6">
          <div className="mb-6">
            <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <ArrowLeft className="w-4 h-4" /> Back to Ledepost
            </Link>
          </div>
          <h1 className="font-heading font-bold text-xl mb-2">Profile not found</h1>
          <p className="text-sm text-muted-foreground">This profile doesn't exist or isn't public.</p>
        </div>
      </div>
    );
  }

  const { profile, items } = state;
  const isOwner = user?.id === profile.user_id;

  return (
    <div className={shell}>
      <div className="pt-6">
        <div className="mb-6">
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
            <ArrowLeft className="w-4 h-4" /> Ledepost
          </Link>
        </div>

        {isOwner && !profile.is_public && (
          <div className="mb-4 rounded border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
            Only you can see this page. Turn on "Show my profile publicly" in your Profile to share it.
          </div>
        )}

        <span className="text-[10px] tracking-[0.25em] uppercase text-primary">[ MUST-READ ]</span>
        <h1 className="font-heading font-bold text-2xl mt-2">{profile.display_name}</h1>
        {profile.bio && <p className="text-sm text-muted-foreground mt-1">{profile.bio}</p>}
        <p className="text-xs text-muted-foreground mt-3">
          {items.length} {items.length === 1 ? "story" : "stories"} recommended on Ledepost
          {!user && (
            <>
              {" · "}
              <Link to="/auth" className="text-primary hover:underline">Make your own list</Link>
            </>
          )}
        </p>

        <div className="flex flex-wrap gap-2 mt-4">
          {profile.is_public && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => shareProfileLink(profile.username, profile.display_name)}
            >
              <Share2 className="w-3.5 h-3.5" /> Share list
            </Button>
          )}
          {isOwner && (
            <Button size="sm" variant="outline" className="gap-1.5" asChild>
              <Link to="/must-read">
                <Pencil className="w-3.5 h-3.5" /> Edit list
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="mt-8 border-t border-border">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8">
            {isOwner ? (
              <>
                Your list is empty. Tap the <Star className="inline w-3.5 h-3.5 -mt-0.5" /> star on any story to add it.
              </>
            ) : (
              "No stories here yet."
            )}
          </p>
        ) : (
          <ol>
            {items.map((m, i) => (
              <li key={m.id} className="py-6 border-b border-border flex gap-4">
                <span className="font-heading text-2xl font-semibold text-primary/80 w-7 shrink-0 tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                    {m.newsroom_slug ? (
                      <Link to={`/newsroom/${m.newsroom_slug}`} className="hover:text-foreground">
                        {m.newsroom_name}
                      </Link>
                    ) : (
                      m.newsroom_name
                    )}
                    {m.published_at && <span> · {formatDate(m.published_at)}</span>}
                  </div>
                  <a
                    href={addUtm(m.url, "ledepost")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block mt-1"
                  >
                    <h2 className="font-heading font-semibold text-lg leading-snug group-hover:text-primary transition-colors">
                      {cleanTitle(m.title)}
                      <ExternalLink className="inline w-3.5 h-3.5 ml-1.5 -mt-0.5 opacity-60" />
                    </h2>
                  </a>
                  {m.summary && (
                    <p className="text-sm text-foreground/70 leading-snug mt-1 line-clamp-2">{cleanText(m.summary)}</p>
                  )}
                  {m.note && (
                    <blockquote className="mt-3 border-l-2 border-primary pl-3 text-sm italic text-foreground/90">
                      {m.note}
                    </blockquote>
                  )}
                </div>
                {m.image_url && (
                  <img
                    src={resizedImageUrl(m.image_url, 240)}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="hidden sm:block w-28 h-20 object-cover shrink-0 bg-secondary"
                    onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      {!user && (
        <aside className="mt-10 rounded-lg border border-primary/40 bg-primary/5 p-5">
          <h2 className="font-heading font-semibold text-lg">Make your own Must-Read list</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Ledepost brings together the latest reporting from independent investigative newsrooms, in
            one free feed.
          </p>
          <ul className="text-sm mt-3 space-y-1.5">
            <li className="flex gap-2"><Star className="w-4 h-4 text-primary shrink-0 mt-0.5" /> Star the stories that matter and share your own list</li>
            <li className="flex gap-2"><UserPlus className="w-4 h-4 text-primary shrink-0 mt-0.5" /> Follow newsrooms and get their new stories first</li>
            <li className="flex gap-2"><Languages className="w-4 h-4 text-primary shrink-0 mt-0.5" /> Read and translate stories in your language</li>
          </ul>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button asChild>
              <Link to="/auth">Sign up free</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/">Browse stories</Link>
            </Button>
          </div>
        </aside>
      )}
    </div>
  );
}
