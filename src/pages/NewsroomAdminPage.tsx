import { useEffect, useState, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, ArrowDown, ArrowUp, ExternalLink, Search, Pin, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { COUNTRY_LOCATIONS, REGION_LOCATIONS, REGION_HINTS } from "@/lib/locations";
import { cn, formatDate, safeUrl } from "@/lib/utils";
import TransferNewsroom, { newsroomDomain as websiteDomain } from "@/components/TransferNewsroom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SOCIAL_PLATFORMS, SocialIcon, isHttpsUrl, parseSocialLinks, type SocialLinks } from "@/lib/socialLinks";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import { MAX_SUGGESTIONS, useSuggestions, type Suggestion } from "@/hooks/useSuggestions";
import { cleanTitle } from "@/hooks/useFeedData";
import { resizedImageUrl } from "@/lib/images";

const UPDATE_BODY_MAX = 300;
const MAX_FEATURED = 3;

interface Newsroom {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  content_mode: "auto" | "curated" | "both";
  newsletter_url: string | null;
  pending_website: string | null;
  support_url: string | null;
  location: string | null;
  social_links: unknown;
}

interface Story {
  id: string;
  title: string;
  url: string | null;
  source: "auto" | "manual";
  is_hidden: boolean;
  published_at: string;
  featured_at: string | null;
}

interface Update {
  id: string;
  title: string;
  body: string;
  link_url: string | null;
  created_at: string;
  is_hidden: boolean;
}

// Falls back to the columns that existed before the featured-stories migration.
async function loadOwnStories(newsroomId: string) {
  const base = "id, title, url, source, is_hidden, published_at";
  const query = (columns: string) =>
    supabase
      .from("stories")
      .select(columns)
      .eq("newsroom_id", newsroomId)
      .order("published_at", { ascending: false })
      .limit(200);
  const first = await query(`${base}, featured_at`);
  return first.error ? await query(base) : first;
}

export default function NewsroomAdminPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [newsroom, setNewsroom] = useState<Newsroom | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [followerCount, setFollowerCount] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState("stories");
  const bannerVisible = usePrototypeBanner();
  const queryClient = useQueryClient();
  const [savingLocation, setSavingLocation] = useState(false);

  // Search
  const [storySearch, setStorySearch] = useState("");
  const [updateSearch, setUpdateSearch] = useState("");

  // Add story form
  const [storyUrl, setStoryUrl] = useState("");
  const [addingStory, setAddingStory] = useState(false);

  // Suggestions (stories by other newsrooms)
  const { items: suggestions, setItems: setSuggestions, reload: reloadSuggestions } = useSuggestions(
    newsroom?.id ?? null
  );
  const [suggestionUrl, setSuggestionUrl] = useState("");
  const [addingSuggestion, setAddingSuggestion] = useState(false);

  // Update form
  const [editingUpdate, setEditingUpdate] = useState<Update | null>(null);
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [updateLink, setUpdateLink] = useState("");
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Profile links
  const [newsletterUrl, setNewsletterUrl] = useState("");
  const [supportUrl, setSupportUrl] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
  const [savingLinks, setSavingLinks] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [moveUrl, setMoveUrl] = useState("");
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth?redirect=/newsroom-admin", { replace: true });
  }, [user, loading, navigate]);

  const load = useCallback(async () => {
    if (!user) return;
    setPageLoading(true);
    const { data: membership } = await supabase
      .from("newsroom_members")
      .select("newsroom_id, is_owner")
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle();
    if (!membership) {
      setPageLoading(false);
      return;
    }
    const { data: nr } = await supabase
      .from("newsrooms")
      .select("id, name, slug, website, content_mode, newsletter_url, support_url, social_links, pending_website, location")
      .eq("id", membership.newsroom_id)
      .maybeSingle();
    setNewsroom(nr as Newsroom | null);
    if (nr) {
      setNewsletterUrl(nr.newsletter_url ?? "");
      setSupportUrl(nr.support_url ?? "");
      setSocialLinks(parseSocialLinks(nr.social_links));
      const [{ data: st }, { data: up }, { data: fc }] = await Promise.all([
        loadOwnStories(nr.id),
        supabase
          .from("newsroom_updates")
          .select("id, title, body, link_url, created_at, is_hidden")
          .eq("newsroom_id", nr.id)
          .order("created_at", { ascending: false }),
        supabase.rpc("newsroom_follower_count", { _newsroom_id: nr.id }),
      ]);
      const stRows =
        (st as unknown as Array<{
          id: string;
          title: string;
          url: string | null;
          source: "auto" | "manual";
          is_hidden: boolean;
          published_at: string;
          featured_at?: string | null;
        }>) ?? [];
      setStories(
        stRows.map((row) => ({
          id: row.id,
          title: row.title,
          url: row.url,
          source: row.source,
          is_hidden: row.is_hidden,
          published_at: row.published_at,
          featured_at: row.featured_at ?? null,
        })),
      );
      setUpdates((up as Update[]) ?? []);
      setFollowerCount(typeof fc === "number" ? fc : 0);
    }
    setPageLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredStories = useMemo(() => {
    const q = storySearch.trim().toLowerCase();
    const list = q ? stories.filter((s) => s.title.toLowerCase().includes(q)) : stories;
    // Featured stories first, then newest first.
    return [...list].sort((a, b) => Number(!!b.featured_at) - Number(!!a.featured_at));
  }, [stories, storySearch]);

  const featuredCount = stories.filter((s) => s.featured_at).length;

  const toggleFeatured = async (s: Story) => {
    const featured_at = s.featured_at ? null : new Date().toISOString();
    if (featured_at && featuredCount >= MAX_FEATURED) {
      toast.error(`You can feature up to ${MAX_FEATURED} stories. Unfeature one first.`);
      return;
    }
    const { error } = await supabase.from("stories").update({ featured_at }).eq("id", s.id);
    if (error) return toast.error(error.message);
    setStories((prev) => prev.map((x) => (x.id === s.id ? { ...x, featured_at } : x)));
    queryClient.invalidateQueries({ queryKey: ["feed-data"] });
    toast.success(featured_at ? "Story featured on your newsroom page" : "Story no longer featured");
  };

  const saveLocation = async (location: string) => {
    if (!newsroom || location === newsroom.location) return;
    setSavingLocation(true);
    const { error } = await supabase.from("newsrooms").update({ location }).eq("id", newsroom.id);
    setSavingLocation(false);
    if (error) return toast.error(error.message);
    setNewsroom({ ...newsroom, location });
    queryClient.invalidateQueries({ queryKey: ["feed-data"] });
    toast.success(`Location set to ${location}`);
  };

  const filteredUpdates = useMemo(() => {
    const q = updateSearch.trim().toLowerCase();
    if (!q) return updates;
    return updates.filter((u) => u.title.toLowerCase().includes(q) || u.body.toLowerCase().includes(q));
  }, [updates, updateSearch]);

  const setContentMode = async (mode: "auto" | "curated" | "both") => {
    if (!newsroom) return;
    const { error } = await supabase.from("newsrooms").update({ content_mode: mode }).eq("id", newsroom.id);
    if (error) return toast.error(error.message);
    setNewsroom({ ...newsroom, content_mode: mode });
    toast.success("Content mode updated");
  };

  const saveLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsroom) return;
    const newsletter = newsletterUrl.trim();
    const support = supportUrl.trim();
    const social: SocialLinks = {};
    for (const p of SOCIAL_PLATFORMS) {
      const v = (socialLinks[p.key] ?? "").trim();
      if (v) social[p.key] = v;
    }
    const all: [string, string][] = [
      ["Newsletter", newsletter],
      ["Support", support],
      ...SOCIAL_PLATFORMS.map((p) => [p.label, social[p.key] ?? ""] as [string, string]),
    ];
    const invalid = all.find(([, v]) => v && !isHttpsUrl(v));
    if (invalid) {
      toast.error(`${invalid[0]}: please enter a full link starting with https://`);
      return;
    }
    setSavingLinks(true);
    const { error } = await supabase
      .from("newsrooms")
      .update({ newsletter_url: newsletter || null, support_url: support || null, social_links: social })
      .eq("id", newsroom.id);
    setSavingLinks(false);
    if (error) return toast.error(error.message);
    setSocialLinks(social);
    toast.success("Profile links saved");
  };

  const requestMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsroom) return;
    setMoving(true);
    const { error } = await supabase.rpc("request_newsroom_move", { _newsroom_id: newsroom.id, _new_website: moveUrl });
    setMoving(false);
    if (error) return toast.error(error.message);
    setMoveUrl("");
    toast.success("Move started. Now confirm an email on the new domain.");
    load();
  };

  const cancelMove = async () => {
    if (!newsroom) return;
    const { error } = await supabase.rpc("cancel_newsroom_move", { _newsroom_id: newsroom.id });
    if (error) return toast.error(error.message);
    toast.success("Website move cancelled");
    load();
  };

  const addStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsroom) return;
    setAddingStory(true);
    try {
      const { data, error } = await supabase.functions.invoke("add-curated-story", {
        body: { newsroom_id: newsroom.id, url: storyUrl },
      });
      if (error) throw error;
      if (data && (data as { error?: string }).error) throw new Error((data as { error: string }).error);
      toast.success("Story added");
      setStoryUrl("");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add story");
    } finally {
      setAddingStory(false);
    }
  };

  const addSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsroom) return;
    setAddingSuggestion(true);
    try {
      const { data, error } = await supabase.functions.invoke("add-newsroom-suggestion", {
        body: { newsroom_id: newsroom.id, url: suggestionUrl.trim() },
      });
      // The function answers with { error } and a 4xx status for problems the owner can fix.
      const message =
        (data as { error?: string } | null)?.error ??
        (error ? await (error as { context?: Response }).context?.json?.().then((b) => b?.error).catch(() => null) : null);
      if (message || error) throw new Error(message || "Could not add the suggestion");
      toast.success(`Suggestion added: ${(data as { source?: string }).source ?? "story"}`);
      setSuggestionUrl("");
      reloadSuggestions();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not add the suggestion");
    } finally {
      setAddingSuggestion(false);
    }
  };

  const removeSuggestion = async (x: Suggestion) => {
    const { error } = await supabase.from("newsroom_suggestions").delete().eq("id", x.id);
    if (error) return toast.error(error.message);
    setSuggestions((prev) => prev.filter((y) => y.id !== x.id));
    toast.success("Suggestion removed");
  };

  const moveSuggestion = async (index: number, dir: -1 | 1) => {
    const a = suggestions[index];
    const b = suggestions[index + dir];
    if (!a || !b) return;
    // Swap places; if both had the same position, spread them out.
    const posA = b.position === a.position ? a.position + dir : b.position;
    const posB = a.position;
    const reordered = [...suggestions];
    reordered[index] = { ...b, position: posB };
    reordered[index + dir] = { ...a, position: posA };
    setSuggestions(reordered);
    const [r1, r2] = await Promise.all([
      supabase.from("newsroom_suggestions").update({ position: posA }).eq("id", a.id),
      supabase.from("newsroom_suggestions").update({ position: posB }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) {
      toast.error((r1.error ?? r2.error)!.message);
      reloadSuggestions();
    }
  };

  const toggleHidden = async (s: Story) => {
    const { error } = await supabase.from("stories").update({ is_hidden: !s.is_hidden }).eq("id", s.id);
    if (error) return toast.error(error.message);
    setStories((prev) =>
      prev.map((x) =>
        x.id === s.id ? { ...x, is_hidden: !x.is_hidden, featured_at: x.is_hidden ? x.featured_at : null } : x
      )
    );
    queryClient.invalidateQueries({ queryKey: ["feed-data"] });
  };

  const deleteStory = async (id: string) => {
    if (!confirm("Delete this story permanently?")) return;
    const { error } = await supabase.from("stories").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setStories((prev) => prev.filter((x) => x.id !== id));
    toast.success("Story deleted");
  };

  const resetUpdateForm = () => {
    setEditingUpdate(null);
    setUpdateTitle("");
    setUpdateBody("");
    setUpdateLink("");
  };

  const startEdit = (u: Update) => {
    setEditingUpdate(u);
    setUpdateTitle(u.title);
    setUpdateBody(u.body);
    setUpdateLink(u.link_url ?? "");
  };

  const saveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsroom || !user) return;
    if (updateBody.length > UPDATE_BODY_MAX) {
      toast.error(`Body must be ${UPDATE_BODY_MAX} characters or fewer`);
      return;
    }
    setSavingUpdate(true);
    try {
      const payload = {
        title: updateTitle.trim(),
        body: updateBody.trim(),
        link_url: updateLink.trim() || null,
      };
      if (editingUpdate) {
        const { error } = await supabase.from("newsroom_updates").update(payload).eq("id", editingUpdate.id);
        if (error) throw error;
        toast.success("Update saved");
      } else {
        const { error } = await supabase
          .from("newsroom_updates")
          .insert({ ...payload, newsroom_id: newsroom.id, author_id: user.id });
        if (error) throw error;
        toast.success("Update posted");
      }

      resetUpdateForm();
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save update");
    } finally {
      setSavingUpdate(false);
    }
  };

  const toggleUpdateHidden = async (u: Update) => {
    const { error } = await supabase.from("newsroom_updates").update({ is_hidden: !u.is_hidden }).eq("id", u.id);
    if (error) return toast.error(error.message);
    setUpdates((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_hidden: !x.is_hidden } : x)));
  };

  const deleteUpdate = async (id: string) => {
    if (!confirm("Delete this update permanently?")) return;
    const { error } = await supabase.from("newsroom_updates").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setUpdates((prev) => prev.filter((u) => u.id !== id));
    toast.success("Update deleted");
  };

  if (loading || pageLoading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  if (!newsroom) {
    return (
      <div className="min-h-screen px-5 py-10 max-w-md mx-auto">
        <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-6">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="font-heading font-bold text-xl mb-3">No newsroom yet</h1>
        <p className="text-sm text-muted-foreground mb-4">
          You don't own a newsroom. Start a claim to get access to this dashboard.
        </p>
        <Link to="/claim">
          <Button>Claim a newsroom</Button>
        </Link>
      </div>
    );
  }

  const bodyOver = updateBody.length > UPDATE_BODY_MAX;

  return (
    <div className={cn("min-h-screen pb-24 max-w-2xl mx-auto px-5", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="flex items-center pt-6 mb-6">
        <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
      </div>

      <span className="text-[10px] tracking-[0.25em] uppercase text-primary">[ DASHBOARD ]</span>
      <h1 className="font-heading font-bold text-2xl mt-2 mb-2">{newsroom.name}</h1>
      <p className="text-xs text-muted-foreground mb-6">
        <span className="font-semibold text-foreground">{followerCount ?? "—"}</span>{" "}
        {followerCount === 1 ? "follower" : "followers"} on Ledepost
      </p>

      {/* Content mode */}
      <section className="mb-6">
        <h2 className="font-heading font-semibold text-sm tracking-wider text-muted-foreground mb-2">Content mode</h2>
        <div className="flex gap-2">
          {(["auto", "curated", "both"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setContentMode(m)}
              className={`px-3 py-1.5 text-xs uppercase rounded border ${
                newsroom.content_mode === m
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              {m === "curated" ? "manual" : m}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {newsroom.content_mode === "curated" &&
            "Manual mode: your newsroom feed only shows stories you add by URL. No automatic scraping is performed."}
          {newsroom.content_mode === "auto" &&
            "Auto mode: we automatically scrape your website every 6 hours and add new stories to your feed."}
          {newsroom.content_mode === "both" &&
            "Both mode: we auto-scrape your site every 6 hours, and you can also add stories manually by URL."}
        </p>
      </section>

      {/* Location */}
      <section className="mb-6">
        <h2 className="font-heading font-semibold text-sm tracking-wider text-muted-foreground mb-1">Location</h2>
        <p className="text-xs text-muted-foreground mb-2">
          Readers filter the feed by location, so choose where your newsroom reports from. Pick Europe or
          International if you cover several countries.
        </p>
        <Select value={newsroom.location ?? undefined} onValueChange={saveLocation} disabled={savingLocation}>
          <SelectTrigger className="w-full sm:w-72" aria-label="Newsroom location">
            <SelectValue placeholder="Choose a location" />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            <SelectGroup>
              <SelectLabel>Several countries</SelectLabel>
              {REGION_LOCATIONS.map((loc) => (
                <SelectItem key={loc} value={loc}>
                  {loc} <span className="text-muted-foreground">· {REGION_HINTS[loc]}</span>
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Country</SelectLabel>
              {COUNTRY_LOCATIONS.map((loc) => (
                <SelectItem key={loc} value={loc}>
                  {loc}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </section>

      {/* Profile links */}
      <section className="mb-8">
        <h2 className="font-heading font-semibold text-sm tracking-wider text-muted-foreground mb-1">Profile links</h2>
        <p className="text-xs text-muted-foreground mb-3">
          These appear on your newsroom's page on Ledepost. Leave a field empty to hide it.
        </p>
        <form onSubmit={saveLinks} className="space-y-4 p-4 border border-border rounded">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="newsletter-url">Newsletter sign-up</Label>
              <Input
                id="newsletter-url"
                type="url"
                inputMode="url"
                value={newsletterUrl}
                onChange={(e) => setNewsletterUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>
            <div>
              <Label htmlFor="support-url">Support us (donations, membership)</Label>
              <Input
                id="support-url"
                type="url"
                inputMode="url"
                value={supportUrl}
                onChange={(e) => setSupportUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Social media</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {SOCIAL_PLATFORMS.map((p) => (
                <div key={p.key} className="flex items-center gap-2">
                  <SocialIcon platform={p} className="w-4 h-4 shrink-0 text-muted-foreground" />
                  <Input
                    aria-label={p.label}
                    type="url"
                    inputMode="url"
                    value={socialLinks[p.key] ?? ""}
                    onChange={(e) => setSocialLinks((prev) => ({ ...prev, [p.key]: e.target.value }))}
                    placeholder={p.placeholder}
                    className="h-9 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={savingLinks}>
            {savingLinks ? "Saving…" : "Save links"}
          </Button>
        </form>
      </section>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full grid grid-cols-3 mb-6">
          <TabsTrigger value="stories">Stories ({stories.length})</TabsTrigger>
          <TabsTrigger value="updates">Updates ({updates.length})</TabsTrigger>
          <TabsTrigger value="suggestions">Suggestions ({suggestions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="stories" className="space-y-6">
          {/* Add story — hidden when auto-only */}
          {newsroom.content_mode !== "auto" && (
            <section>
              <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-2">
                Add story by URL
              </h2>
              <form onSubmit={addStory} className="space-y-2">
                <Input
                  placeholder="https://…"
                  value={storyUrl}
                  onChange={(e) => setStoryUrl(e.target.value)}
                  required
                />
                <Button type="submit" disabled={addingStory} className="w-full">
                  {addingStory ? "Adding…" : "Add story"}
                </Button>
              </form>
            </section>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search stories…"
              value={storySearch}
              onChange={(e) => setStorySearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Stories */}
          <section>
            <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-1">
              Stories ({filteredStories.length}
              {storySearch ? ` / ${stories.length}` : ""})
            </h2>
            <p className="text-xs text-muted-foreground mb-3">
              Feature up to {MAX_FEATURED} stories to pin them to the top of your newsroom page, whatever their
              date. <span className="text-foreground font-medium">{featuredCount}/{MAX_FEATURED} featured.</span>{" "}
              Stories are removed from Ledepost 3 months after publication, featured or not.
            </p>
            <div className="space-y-2">
              {filteredStories.map((s) => (
                <div
                  key={s.id}
                  className={cn("p-3 rounded border space-y-2", s.featured_at ? "border-primary/60" : "border-border")}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{s.title}</div>
                      <div className="text-xs text-muted-foreground flex gap-2">
                        <span>{s.source}</span>
                        <span>·</span>
                        <span>{formatDate(s.published_at)}</span>
                        {s.is_hidden && <span className="text-orange-600">· hidden</span>}
                        {s.featured_at && (
                          <span className="inline-flex items-center gap-0.5 text-primary">
                            · <Pin className="w-3 h-3" /> featured
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {s.is_hidden && (
                        <Button size="sm" variant="destructive" onClick={() => deleteStory(s.id)}>
                          Delete
                        </Button>
                      )}
                      {!s.is_hidden && (
                        <Button
                          size="sm"
                          variant={s.featured_at ? "default" : "outline"}
                          onClick={() => toggleFeatured(s)}
                          disabled={!s.featured_at && featuredCount >= MAX_FEATURED}
                          title={
                            !s.featured_at && featuredCount >= MAX_FEATURED
                              ? `You can feature up to ${MAX_FEATURED} stories`
                              : undefined
                          }
                          className="gap-1"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          {s.featured_at ? "Unfeature" : "Feature"}
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => toggleHidden(s)}>
                        {s.is_hidden ? "Unhide" : "Hide"}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {filteredStories.length === 0 && <p className="text-xs text-muted-foreground">No stories match.</p>}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="updates" className="space-y-6">
          {/* Add new update at the top */}
          <section>
            <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-2">
              {editingUpdate ? "Edit update" : "Post a new update"}
            </h2>
            <form onSubmit={saveUpdate} className="space-y-3 p-4 border border-border rounded">
              <div>
                <Label htmlFor="utitle">Title</Label>
                <Input
                  id="utitle"
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div>
                <Label htmlFor="ubody">Body</Label>
                <Textarea
                  id="ubody"
                  value={updateBody}
                  onChange={(e) => setUpdateBody(e.target.value)}
                  maxLength={UPDATE_BODY_MAX}
                  required
                  rows={3}
                />
                <div className={`text-xs mt-1 ${bodyOver ? "text-destructive" : "text-muted-foreground"}`}>
                  {updateBody.length}/{UPDATE_BODY_MAX}
                </div>
              </div>
              <div>
                <Label htmlFor="ulink">Link (optional)</Label>
                <Input
                  id="ulink"
                  type="url"
                  value={updateLink}
                  onChange={(e) => setUpdateLink(e.target.value)}
                  placeholder="https://…"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={savingUpdate || bodyOver}>
                  {savingUpdate ? "Saving…" : editingUpdate ? "Save changes" : "Post update"}
                </Button>
                {editingUpdate && (
                  <Button type="button" variant="outline" onClick={resetUpdateForm}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </section>

          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search updates…"
              value={updateSearch}
              onChange={(e) => setUpdateSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Previous updates below */}
          <section>
            <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-2">
              Previous updates ({filteredUpdates.length}
              {updateSearch ? ` / ${updates.length}` : ""})
            </h2>
            <div className="space-y-2">
              {filteredUpdates.map((u) => (
                <div key={u.id} className="p-3 rounded border border-border">
                  <div className="text-sm font-semibold">
                    {u.title}
                    {u.is_hidden && <span className="ml-2 text-xs text-orange-600">· hidden</span>}
                  </div>
                  <p className="text-sm mt-1">{u.body}</p>
                  {u.link_url && (
                    <a href={safeUrl(u.link_url)} target="_blank" rel="noreferrer" className="text-xs text-primary">
                      {u.link_url}
                    </a>
                  )}
                  <div className="flex gap-3 mt-2">
                    <button onClick={() => startEdit(u)} className="text-xs text-muted-foreground">
                      Edit
                    </button>
                    <button onClick={() => toggleUpdateHidden(u)} className="text-xs text-muted-foreground">
                      {u.is_hidden ? "Unhide" : "Hide"}
                    </button>
                    <button onClick={() => deleteUpdate(u.id)} className="text-xs text-destructive">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {filteredUpdates.length === 0 && <p className="text-xs text-muted-foreground">No updates match.</p>}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="suggestions" className="space-y-6">
          <section>
            <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-1">
              Suggest a story by another newsroom
            </h2>
            <p className="text-xs text-muted-foreground mb-3">
              Recommend up to {MAX_SUGGESTIONS} stories by other newsrooms, on Ledepost or not. They appear in a
              Suggestions tab on your newsroom page, with credit to the newsroom that published them, until you remove
              them. <span className="text-foreground font-medium">{suggestions.length}/{MAX_SUGGESTIONS} used.</span>
            </p>
            <form onSubmit={addSuggestion} className="space-y-2">
              <Input
                type="url"
                inputMode="url"
                placeholder="https://… (link to the story)"
                aria-label="Link to the story you want to suggest"
                value={suggestionUrl}
                onChange={(e) => setSuggestionUrl(e.target.value)}
                disabled={suggestions.length >= MAX_SUGGESTIONS}
                required
              />
              <Button
                type="submit"
                disabled={addingSuggestion || suggestions.length >= MAX_SUGGESTIONS}
                className="w-full"
              >
                {addingSuggestion
                  ? "Adding…"
                  : suggestions.length >= MAX_SUGGESTIONS
                    ? `Limit reached: remove one to add another`
                    : "Add suggestion"}
              </Button>
            </form>
          </section>

          <section>
            <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-2">
              Your suggestions ({suggestions.length})
            </h2>
            {suggestions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No suggestions yet. Paste a link above to recognise another newsroom's work.
              </p>
            ) : (
              <ol className="space-y-2">
                {suggestions.map((x, i) => (
                  <li key={x.id} className="p-3 rounded border border-border flex items-start gap-3">
                    <span className="font-heading text-sm font-semibold text-primary/80 w-4 shrink-0 tabular-nums">
                      {i + 1}
                    </span>
                    <SuggestionThumb src={x.imageUrl} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground truncate">
                        {x.sourceName}
                      </div>
                      <a
                        href={safeUrl(x.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold leading-snug hover:text-primary"
                      >
                        {cleanTitle(x.title)}
                        <ExternalLink className="inline w-3 h-3 ml-1 -mt-0.5 opacity-60" />
                      </a>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => moveSuggestion(i, -1)}
                        disabled={i === 0}
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => moveSuggestion(i, 1)}
                        disabled={i === suggestions.length - 1}
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removeSuggestion(x)}
                        aria-label={`Remove ${cleanTitle(x.title)}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </TabsContent>
      </Tabs>
      {/* Website */}
      <section className="mt-10 pt-6 border-t border-border">
        <h2 className="font-heading font-semibold text-sm tracking-wider text-muted-foreground mb-1">Website</h2>
        <p className="text-sm mb-3">
          {newsroom.website ? (
            <a href={safeUrl(newsroom.website)} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              {newsroom.website}
            </a>
          ) : (
            <span className="text-muted-foreground">No website on file</span>
          )}
        </p>
        {newsroom.pending_website ? (
          <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm space-y-2">
            <p>
              Moving to <strong>{newsroom.pending_website}</strong>.
            </p>
            <p className="text-muted-foreground text-xs">
              To finish, change your login email to an address ending in{" "}
              <strong className="text-foreground">@{websiteDomain(newsroom.pending_website)}</strong> in{" "}
              <Link to="/profile" className="text-primary hover:underline">Profile → Account</Link>, then click the
              confirmation link we email to it. The website switches as soon as you confirm.
            </p>
            <Button size="sm" variant="outline" onClick={cancelMove}>
              Cancel move
            </Button>
          </div>
        ) : (
          <form onSubmit={requestMove} className="space-y-2">
            <Label htmlFor="move-url" className="text-xs text-muted-foreground font-normal">
              Has your newsroom moved to a new website? Enter the new address. You'll confirm it with an email on the new
              domain.
            </Label>
            <div className="flex gap-2">
              <Input
                id="move-url"
                value={moveUrl}
                onChange={(e) => setMoveUrl(e.target.value)}
                placeholder="https://newdomain.org"
                inputMode="url"
              />
              <Button type="submit" variant="outline" disabled={moving || !moveUrl.trim()}>
                {moving ? "Saving…" : "Start move"}
              </Button>
            </div>
          </form>
        )}
      </section>

      {/* Ownership */}
      <section className="mt-10 pt-6 border-t border-border">
        <h2 className="font-heading font-semibold text-sm tracking-wider text-muted-foreground mb-1">Ownership</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Leaving, or someone else should run this page? Hand {newsroom.name} over to a colleague.
        </p>
        <Button variant="outline" size="sm" onClick={() => setTransferOpen(true)}>
          Transfer to a colleague
        </Button>
      </section>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer {newsroom.name}</DialogTitle>
          </DialogHeader>
          <TransferNewsroom
            newsroom={{ id: newsroom.id, name: newsroom.name, website: newsroom.website }}
            onCancel={() => setTransferOpen(false)}
            onDone={() => navigate("/profile", { replace: true })}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Small story image in the dashboard's suggestions list (hidden if it won't load). */
function SuggestionThumb({ src }: { src: string | null }) {
  // 0 = resized copy, 1 = original, 2 = hide
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [src]);
  if (!src || !/^https?:\/\//i.test(src) || stage === 2) return null;
  return (
    <img
      src={stage === 0 ? resizedImageUrl(src, 160) : src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setStage((n) => n + 1)}
      className="w-16 h-12 shrink-0 object-cover bg-secondary rounded"
    />
  );
}
