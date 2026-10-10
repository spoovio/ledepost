import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import LedepostLogo from "@/components/LedepostLogo";

interface Newsroom {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  claimed?: boolean;
}

export default function ClaimPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [newsrooms, setNewsrooms] = useState<Newsroom[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Newsroom | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSubmit, setShowSubmit] = useState(false);
  const bannerVisible = usePrototypeBanner();
  const [subForm, setSubForm] = useState({ name: "", website: "", contact_email: "", location: "", notes: "" });

  useEffect(() => {
    if (!loading && !user) navigate("/auth?redirect=/claim", { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    (async () => {
      const [{ data: nrs }, { data: claimedIds }] = await Promise.all([
        supabase.from("newsrooms").select("id, name, slug, website").order("name"),
        (supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown }>)("claimed_newsroom_ids"),
      ]);
      const arr = Array.isArray(claimedIds) ? claimedIds : [];
      const claimedSet = new Set<string>(
        arr.map((r: unknown) => (typeof r === "string" ? r : (r as { claimed_newsroom_ids: string }).claimed_newsroom_ids)),
      );
      setNewsrooms((nrs ?? []).map((n) => ({ ...n, claimed: claimedSet.has(n.id) })));
    })();
  }, []);

  const [tab, setTab] = useState<"available" | "claimed">("available");
  const baseList = newsrooms.filter((n) => (tab === "available" ? !n.claimed : n.claimed));
  const filtered = query
    ? baseList.filter((n) => n.name.toLowerCase().includes(query.toLowerCase()))
    : baseList.slice(0, 50);

  const emailDomain = user?.email?.split("@")[1]?.toLowerCase() ?? "";
  const websiteDomain = (() => {
    if (!selected?.website) return "";
    try {
      return new URL(selected.website).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return "";
    }
  })();
  const domainsMatch =
    !!emailDomain && !!websiteDomain &&
    (emailDomain === websiteDomain || emailDomain.endsWith("." + websiteDomain));

  const submit = async (method: "email_domain" | "manual") => {
    if (!selected || !user) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("newsroom_claims").insert({
        newsroom_id: selected.id,
        user_id: user.id,
        email: user.email!,
        method,
        notes: method === "manual" ? notes : null,
      });
      if (error) throw error;
      if (method === "email_domain") {
        const { error: fnErr } = await supabase.functions.invoke("confirm-newsroom-claim", {
          body: { newsroom_id: selected.id },
        });
        if (fnErr) throw fnErr;
        toast.success("Claim approved! Redirecting…");
        navigate("/newsroom-admin", { replace: true });
      } else {
        toast.success("Claim submitted. An admin will review it shortly.");
        navigate("/profile", { replace: true });
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit claim");
    } finally {
      setBusy(false);
    }
  };

  const submitNewNewsroom = async () => {
    if (!user) return;
    const name = subForm.name.trim();
    const website = subForm.website.trim();
    const contact_email = subForm.contact_email.trim();
    if (!name || !website || !contact_email) {
      toast.error("Name, website and contact email are required");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from("newsroom_submissions").insert({
        submitted_by: user.id,
        name,
        website,
        contact_email,
        location: subForm.location.trim() || null,
        notes: subForm.notes.trim() || null,
      });
      if (error) throw error;
      toast.success("Submitted! We'll review your newsroom shortly.");
      navigate("/profile", { replace: true });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("min-h-[100dvh] bg-background px-5 pb-24", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="flex items-center justify-between pt-6 mb-8">
        <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <LedepostLogo className="h-5" />
      </div>

      <div className="max-w-md mx-auto">
        <span className="text-[10px] tracking-[0.25em] uppercase text-primary">[ CLAIM ]</span>
        <h1 className="font-heading font-bold text-2xl mt-2 mb-3">Claim your newsroom</h1>
        <div className="mb-6 text-sm text-muted-foreground">
          <p className="mb-2">Claiming your newsroom lets you:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Add newsletter sign-up and support buttons to your newsroom's page</li>
            <li>Link your social media profiles and podcasts</li>
            <li>Post updates to your followers and see how many readers follow you</li>
            <li>Choose which stories appear, or add them yourself</li>
          </ul>
        </div>

        {selected ? null : showSubmit ? (
          <div className="space-y-4">
            <button onClick={() => setShowSubmit(false)} className="text-xs text-primary">
              ← Back to search
            </button>
            <h2 className="font-heading font-semibold text-lg">Submit your newsroom</h2>
            <p className="text-sm text-muted-foreground">
              Tell us about your newsroom. An admin will review and add it to Ledepost.
            </p>
            <div>
              <Label htmlFor="sn-name">Newsroom name *</Label>
              <Input id="sn-name" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="sn-web">Website *</Label>
              <Input id="sn-web" placeholder="https://example.com" value={subForm.website} onChange={(e) => setSubForm({ ...subForm, website: e.target.value })} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="sn-email">Contact email *</Label>
              <Input id="sn-email" type="email" value={subForm.contact_email} onChange={(e) => setSubForm({ ...subForm, contact_email: e.target.value })} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="sn-loc">Location</Label>
              <Input id="sn-loc" placeholder="City, Country" value={subForm.location} onChange={(e) => setSubForm({ ...subForm, location: e.target.value })} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="sn-notes">Notes</Label>
              <Textarea id="sn-notes" rows={4} placeholder="Anything else we should know" value={subForm.notes} onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })} className="mt-1.5" />
            </div>
            <Button onClick={submitNewNewsroom} disabled={busy} className="w-full">
              {busy ? "Submitting…" : "Submit newsroom"}
            </Button>
          </div>
        ) : (
          <>
            <Tabs value={tab} onValueChange={(v) => { setTab(v as "available" | "claimed"); setSelected(null); }}>
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="available">Available</TabsTrigger>
                <TabsTrigger value="claimed">Claimed</TabsTrigger>
              </TabsList>
            </Tabs>
            <Label htmlFor="search" className="mt-4 block">Find your newsroom</Label>
            <Input
              id="search"
              placeholder="Search newsrooms…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-1.5"
            />
            <div className="mt-4 space-y-1 max-h-96 overflow-auto">
              {filtered.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setSelected(n)}
                  className="w-full text-left p-3 rounded-md border border-border hover:bg-muted text-sm"
                >
                  <div className="font-semibold flex items-center justify-between gap-2">
                    <span>{n.name}</span>
                    {n.claimed && (
                      <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Claimed</span>
                    )}
                  </div>
                  {n.website && <div className="text-xs text-muted-foreground">{n.website}</div>}
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {tab === "claimed" ? "No claimed newsrooms yet." : "No newsrooms found."}
                </p>
              )}
            </div>
            {tab === "available" && (
              <div className="mt-6 p-4 rounded-md border border-dashed border-border text-sm">
                <p className="text-muted-foreground mb-2">Can't find your newsroom?</p>
                <Button variant="outline" size="sm" onClick={() => setShowSubmit(true)}>
                  Submit it for review
                </Button>
              </div>
            )}
          </>
        )}
        {selected && selected.claimed && (
          <div className="space-y-5">
            <div className="p-4 rounded-md border border-border">
              <div className="font-semibold">{selected.name}</div>
              {selected.website && <div className="text-xs text-muted-foreground">{selected.website}</div>}
              <button onClick={() => setSelected(null)} className="mt-2 text-xs text-primary">Change</button>
            </div>
            <div className="p-4 rounded-md border border-border bg-muted/40 text-sm">
              Someone else from <span className="font-semibold">{selected.name}</span> has already claimed this profile. If you believe this is a mistake, contact admin@spoovio.com.
            </div>
          </div>
        )}
        {selected && !selected.claimed && (
          <div className="space-y-5">
            <div className="p-4 rounded-md border border-border">
              <div className="font-semibold">{selected.name}</div>
              {selected.website && <div className="text-xs text-muted-foreground">{selected.website}</div>}
              <button
                onClick={() => setSelected(null)}
                className="mt-2 text-xs text-primary"
              >
                Change
              </button>
            </div>

            <div className="text-sm">
              <p>
                Your email: <span className="font-mono">{user?.email}</span>
              </p>
              <p className="text-muted-foreground mt-1">
                Newsroom domain: <span className="font-mono">{websiteDomain || "—"}</span>
              </p>
            </div>

            {domainsMatch ? (
              <div className="space-y-3">
                <p className="text-sm text-green-600">
                  Your email matches the newsroom domain. We can approve this instantly.
                </p>
                <Button onClick={() => submit("email_domain")} disabled={busy} className="w-full">
                  {busy ? "Submitting…" : "Approve & continue"}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Your email doesn't match the newsroom's domain. Submit a request and an admin will review it.
                </p>
                <div>
                  <Label htmlFor="notes">Notes for the reviewer</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tell us why you should own this newsroom (your role, links, etc.)"
                    className="mt-1.5"
                    rows={4}
                  />
                </div>
                <Button onClick={() => submit("manual")} disabled={busy} className="w-full">
                  {busy ? "Submitting…" : "Submit for review"}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
