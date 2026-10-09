import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Globe2, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  USERNAME_RE,
  publicProfileUrl,
  suggestPublicProfile,
  type PublicProfile,
} from "@/lib/publicProfile";

export async function shareProfileLink(username: string, displayName: string) {
  const url = publicProfileUrl(username);
  try {
    if (navigator.share) {
      await navigator.share({ title: `${displayName}'s Must-Read list on Ledepost`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch (e) {
    if ((e as DOMException)?.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  }
}

export default function PublicProfileSettings() {
  const { user } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<PublicProfile | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("public_profiles")
      .select("user_id, username, display_name, bio, is_public")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setSaved(data);
          setUsername(data.username);
          setDisplayName(data.display_name);
          setBio(data.bio ?? "");
          setIsPublic(data.is_public);
          setLoaded(true);
        } else {
          // No public profile yet: suggest one from the account name (never the email).
          supabase
            .from("profiles")
            .select("full_name")
            .eq("user_id", user.id)
            .maybeSingle()
            .then(({ data: p }) => {
              const s = suggestPublicProfile(p?.full_name, user.email);
              setUsername(s.username);
              setDisplayName(s.display_name);
              setLoaded(true);
            });
        }
      });
  }, [user]);

  const usernameOk = USERNAME_RE.test(username);
  const changed =
    !saved ||
    saved.username !== username ||
    saved.display_name !== displayName.trim() ||
    (saved.bio ?? "") !== bio.trim() ||
    saved.is_public !== isPublic;

  const save = async (nextPublic = isPublic) => {
    if (!user) return;
    if (!usernameOk) {
      toast.error("Usernames use 3–30 lowercase letters, numbers or hyphens");
      return;
    }
    if (!displayName.trim()) {
      toast.error("Please enter a public name");
      return;
    }
    setSaving(true);
    const row = {
      user_id: user.id,
      username,
      display_name: displayName.trim().slice(0, DISPLAY_NAME_MAX),
      bio: bio.trim().slice(0, BIO_MAX) || null,
      is_public: nextPublic,
    };
    const { error } = await supabase.from("public_profiles").upsert(row, { onConflict: "user_id" });
    setSaving(false);
    if (error) {
      if (error.code === "23505") toast.error("That username is taken. Please try another.");
      else toast.error("Could not save your public profile");
      return false;
    }
    setSaved(row);
    setIsPublic(nextPublic);
    toast.success(nextPublic ? "Your public profile is live" : "Public profile saved (private)");
    return true;
  };

  if (!loaded) return null;

  return (
    <section className="mb-6">
      <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
        <Globe2 className="w-4 h-4" /> Public profile
      </h2>
      <div className="bg-card border border-border rounded-lg p-4 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="pp-public" className="text-sm font-medium">
              Make my profile public
            </Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Anyone with the link can see your public name, bio and Must-Read list. Your email always stays private.
            </p>
          </div>
          <Switch
            id="pp-public"
            checked={isPublic}
            disabled={saving}
            onCheckedChange={(v) => save(v)}
          />
        </div>

        <div>
          <Label htmlFor="pp-name" className="text-xs">Public name</Label>
          <Input
            id="pp-name"
            className="mt-1"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={DISPLAY_NAME_MAX}
          />
        </div>

        <div>
          <Label htmlFor="pp-username" className="text-xs">Username</Label>
          <div className="mt-1 flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
            <span className="pl-3 text-sm text-muted-foreground select-none">ledepost.com/u/</span>
            <input
              id="pp-username"
              className="flex-1 min-w-0 bg-transparent py-2 pr-3 text-sm outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              maxLength={30}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          {!usernameOk && (
            <p className="text-xs text-destructive mt-1">3–30 lowercase letters, numbers or hyphens.</p>
          )}
        </div>

        <div>
          <Label htmlFor="pp-bio" className="text-xs">Short bio (optional)</Label>
          <Textarea
            id="pp-bio"
            className="mt-1"
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={BIO_MAX}
            placeholder="e.g. Data journalist in Athens"
          />
          <div className="text-[11px] text-muted-foreground mt-1 text-right">
            {bio.length}/{BIO_MAX}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => save()} disabled={!changed || saving || !usernameOk}>
            {saving ? "Saving…" : "Save"}
          </Button>
          {saved?.is_public && (
            <>
              <Button size="sm" variant="outline" className="gap-1.5" asChild>
                <Link to={`/u/${saved.username}`}>
                  <Link2 className="w-3.5 h-3.5" /> View
                </Link>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => shareProfileLink(saved.username, saved.display_name)}
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
