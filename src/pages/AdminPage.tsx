import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { formatDate, cn, safeUrl } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";
import LedepostLogo from "@/components/LedepostLogo";

interface Claim {
  id: string;
  newsroom_id: string;
  user_id: string;
  email: string;
  method: "email_domain" | "manual";
  status: "pending" | "approved" | "rejected";
  notes: string | null;
  created_at: string;
}

interface DomainChange {
  id: string;
  old_website: string | null;
  new_website: string;
  created_at: string;
  newsrooms: { name: string; feed_url: string | null; sitemap_url: string | null } | null;
}

interface WaitlistRow {
  id: string;
  email: string;
  created_at: string;
  source: string | null;
}

interface Submission {
  id: string;
  name: string;
  website: string;
  contact_email: string;
  location: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

export default function AdminPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [newsroomNames, setNewsroomNames] = useState<Record<string, string>>({});
  const [waitlist, setWaitlist] = useState<WaitlistRow[]>([]);
  const [domainChanges, setDomainChanges] = useState<DomainChange[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const bannerVisible = usePrototypeBanner();

  useEffect(() => {
    if (!loading && !user) navigate("/auth?redirect=/admin", { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const load = useCallback(async () => {
    const [{ data: cls }, { data: wl }, { data: subs }, { data: moves }] = await Promise.all([
      supabase
        .from("newsroom_claims")
        .select("id, newsroom_id, user_id, email, method, status, notes, created_at")
        .eq("status", "pending")
        .eq("method", "manual")
        .order("created_at", { ascending: false }),
      supabase
        .from("signup_waitlist")
        .select("id, email, created_at, source")
        .order("created_at", { ascending: false }),
      supabase
        .from("newsroom_submissions")
        .select("id, name, website, contact_email, location, notes, status, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      supabase
        .from("newsroom_domain_changes")
        .select("id, old_website, new_website, created_at, newsrooms(name, feed_url, sitemap_url)")
        .eq("reviewed", false)
        .order("created_at", { ascending: false }),
    ]);
    setDomainChanges((moves as unknown as DomainChange[]) ?? []);
    setClaims((cls as Claim[]) ?? []);
    setWaitlist((wl as WaitlistRow[]) ?? []);
    setSubmissions((subs as Submission[]) ?? []);
    const ids = Array.from(new Set((cls ?? []).map((c) => c.newsroom_id)));
    if (ids.length) {
      const { data: nrs } = await supabase.from("newsrooms").select("id, name").in("id", ids);
      const map: Record<string, string> = {};
      (nrs ?? []).forEach((n) => (map[n.id] = n.name));
      setNewsroomNames(map);
    }
  }, []);

  const markMoveReviewed = async (id: string) => {
    const { error } = await supabase.from("newsroom_domain_changes").update({ reviewed: true }).eq("id", id);
    if (error) return toast.error(error.message);
    setDomainChanges((prev) => prev.filter((d) => d.id !== id));
  };

  const updateSubmission = async (id: string, status: "approved" | "rejected") => {
    const { error } = await supabase
      .from("newsroom_submissions")
      .update({ status, reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Submission ${status}`);
    load();
  };


  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const approve = async (claim: Claim) => {
    try {
      // Check no existing owner
      const { data: existing } = await supabase
        .from("newsroom_members")
        .select("id")
        .eq("newsroom_id", claim.newsroom_id)
        .eq("is_owner", true)
        .maybeSingle();
      if (existing) throw new Error("Newsroom already has an owner");
      const { error: memErr } = await supabase
        .from("newsroom_members")
        .insert({ newsroom_id: claim.newsroom_id, user_id: claim.user_id, is_owner: true });
      if (memErr) throw memErr;
      const { error: upErr } = await supabase
        .from("newsroom_claims")
        .update({ status: "approved", reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
        .eq("id", claim.id);
      if (upErr) throw upErr;
      toast.success("Claim approved");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const reject = async (claim: Claim) => {
    const { error } = await supabase
      .from("newsroom_claims")
      .update({ status: "rejected", reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
      .eq("id", claim.id);
    if (error) return toast.error(error.message);
    toast.success("Claim rejected");
    load();
  };

  const copyWaitlist = () => {
    const csv = "email,created_at,source\n" + waitlist.map((w) => `${w.email},${w.created_at},${w.source ?? ""}`).join("\n");
    navigator.clipboard.writeText(csv);
    toast.success("Waitlist copied as CSV");
  };

  if (loading || isAdmin === null) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Admins only.
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen pb-24 max-w-2xl mx-auto px-5", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="flex items-center justify-between pt-6 mb-6">
        <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <LedepostLogo className="h-5" />
      </div>

      <span className="text-[10px] tracking-[0.25em] uppercase text-primary">[ ADMIN ]</span>
      <h1 className="font-heading font-bold text-2xl mt-2 mb-6">Admin</h1>

      {domainChanges.length > 0 && (
        <section className="mb-8">
          <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">
            Website moves to check ({domainChanges.length})
          </h2>
          <p className="text-xs text-muted-foreground mb-3">
            These newsrooms moved to a new website. Update their feed or sitemap address in Supabase if needed, so
            scraping keeps working, then mark them as checked.
          </p>
          <div className="space-y-3">
            {domainChanges.map((d) => (
              <div key={d.id} className="p-4 rounded border border-border text-sm">
                <div className="font-semibold">{d.newsrooms?.name ?? "Newsroom"}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {d.old_website ?? "—"} → <span className="text-foreground">{d.new_website}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1 break-all">
                  Feed: {d.newsrooms?.feed_url ?? "—"} · Sitemap: {d.newsrooms?.sitemap_url ?? "—"}
                </div>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => markMoveReviewed(d.id)}>
                  Mark as checked
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mb-8">
        <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">
          Pending claims ({claims.length})
        </h2>
        <div className="space-y-3">
          {claims.map((c) => (
            <div key={c.id} className="p-4 rounded border border-border">
              <div className="font-semibold text-sm">{newsroomNames[c.newsroom_id] ?? c.newsroom_id}</div>
              <div className="text-xs text-muted-foreground">{c.email}</div>
              {c.notes && <p className="text-sm mt-2">{c.notes}</p>}
              <div className="flex gap-2 mt-3">
                <Button size="sm" onClick={() => approve(c)}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => reject(c)}>Reject</Button>
              </div>
            </div>
          ))}
          {claims.length === 0 && <p className="text-sm text-muted-foreground">No pending claims.</p>}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3">
          Newsroom submissions ({submissions.length})
        </h2>
        <div className="space-y-3">
          {submissions.map((s) => (
            <div key={s.id} className="p-4 rounded border border-border">
              <div className="font-semibold text-sm">{s.name}</div>
              <a href={safeUrl(s.website)} target="_blank" rel="noreferrer" className="text-xs text-primary break-all">{s.website}</a>
              <div className="text-xs text-muted-foreground mt-1">Contact: {s.contact_email}</div>
              {s.location && <div className="text-xs text-muted-foreground">Location: {s.location}</div>}
              {s.notes && <p className="text-sm mt-2">{s.notes}</p>}
              <div className="flex gap-2 mt-3">
                <Button size="sm" onClick={() => updateSubmission(s.id, "approved")}>Mark approved</Button>
                <Button size="sm" variant="outline" onClick={() => updateSubmission(s.id, "rejected")}>Reject</Button>
              </div>
            </div>
          ))}
          {submissions.length === 0 && <p className="text-sm text-muted-foreground">No new submissions.</p>}
        </div>
      </section>


      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading font-semibold text-sm uppercase tracking-wider text-muted-foreground">
            Waitlist ({waitlist.length})
          </h2>
          <Button size="sm" variant="outline" onClick={copyWaitlist}>Copy CSV</Button>
        </div>
        <div className="space-y-1 max-h-96 overflow-auto">
          {waitlist.map((w) => (
            <div key={w.id} className="text-sm flex justify-between p-2 border-b border-border">
              <span>{w.email}</span>
              <span className="text-xs text-muted-foreground">{formatDate(w.created_at)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
