import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePublicProfile } from "@/hooks/usePublicProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BIO_MAX, DISPLAY_NAME_MAX, USERNAME_RE, publicProfileUrl } from "@/lib/publicProfile";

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

/** Form for the reader's public profile. Used inside a dialog on the Profile page. */
export default function PublicProfileForm({ onDone, startPublic = false }: { onDone?: () => void; startPublic?: boolean }) {
  const { user } = useAuth();
  const { profile, suggestion, isLoading, setProfile } = usePublicProfile();
  const [ready, setReady] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);

  // Fill the form once, when the data first arrives.
  useEffect(() => {
    if (ready || isLoading) return;
    if (profile) {
      setUsername(profile.username);
      setDisplayName(profile.display_name);
      setBio(profile.bio ?? "");
      setIsPublic(startPublic || profile.is_public);
    } else if (suggestion) {
      setUsername(suggestion.username);
      setDisplayName(suggestion.display_name);
      setIsPublic(startPublic);
    }
    setReady(true);
  }, [ready, isLoading, profile, suggestion, startPublic]);

  const usernameOk = USERNAME_RE.test(username);

  const save = async () => {
    if (!user) return;
    if (!usernameOk) return toast.error("Usernames use 3–30 lowercase letters, numbers or hyphens");
    if (!displayName.trim()) return toast.error("Please enter a public name");
    setSaving(true);
    const row = {
      user_id: user.id,
      username,
      display_name: displayName.trim().slice(0, DISPLAY_NAME_MAX),
      bio: bio.trim().slice(0, BIO_MAX) || null,
      is_public: isPublic,
    };
    const { error } = await supabase.from("public_profiles").upsert(row, { onConflict: "user_id" });
    setSaving(false);
    if (error) {
      toast.error(error.code === "23505" ? "That username is taken. Please try another." : "Could not save your profile");
      return;
    }
    setProfile(row);
    toast.success(isPublic ? "Your profile is public" : "Saved. Your profile is private");
    onDone?.();
  };

  if (!ready) return <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="space-y-5">
      <label
        htmlFor="pp-public"
        className="flex items-start justify-between gap-4 rounded-md border border-border p-3 cursor-pointer"
      >
        <span>
          <span className="block text-sm font-medium">Show my profile publicly</span>
          <span className="block text-xs text-muted-foreground mt-0.5">
            Anyone with the link sees your public name, bio and Must-Read list. Never your email.
          </span>
        </span>
        <Switch id="pp-public" checked={isPublic} onCheckedChange={setIsPublic} />
      </label>

      <div>
        <Label htmlFor="pp-name">Public name</Label>
        <Input
          id="pp-name"
          className="mt-1.5"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={DISPLAY_NAME_MAX}
        />
      </div>

      <div>
        <Label htmlFor="pp-username">Your link</Label>
        <div className="mt-1.5 flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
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
        {!usernameOk && <p className="text-xs text-destructive mt-1">3–30 lowercase letters, numbers or hyphens.</p>}
      </div>

      <div>
        <Label htmlFor="pp-bio">
          Short bio <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <Textarea
          id="pp-bio"
          className="mt-1.5"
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

      <Button className="w-full" onClick={save} disabled={saving || !usernameOk}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}
