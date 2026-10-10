import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface OwnedNewsroom {
  id: string;
  name: string;
  website: string | null;
}

export function newsroomDomain(website: string | null): string | null {
  if (!website) return null;
  try {
    return new URL(website).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

/** Form to hand a claimed newsroom over to a colleague with an email on the newsroom's domain. */
export default function TransferNewsroom({
  newsroom,
  onDone,
  onCancel,
}: {
  newsroom: OwnedNewsroom;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const domain = newsroomDomain(newsroom.website);
  const [email, setEmail] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const emailDomain = email.trim().toLowerCase().split("@")[1] ?? "";
  const domainOk = !!domain && !!emailDomain && (emailDomain === domain || emailDomain.endsWith("." + domain));
  const showDomainHint = email.includes("@") && emailDomain.length > 2 && !domainOk;

  const transfer = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("transfer_newsroom_ownership", {
      _newsroom_id: newsroom.id,
      _new_owner_email: email.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not transfer the newsroom");
      setConfirming(false);
      return;
    }
    toast.success(`${newsroom.name} now belongs to ${email.trim()}`);
    onDone();
  };

  if (!domain) {
    return (
      <p className="text-sm text-muted-foreground">
        {newsroom.name} has no website on file, so it can't be transferred. Please contact us.
      </p>
    );
  }

  if (confirming) {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          Transfer <strong>{newsroom.name}</strong> to <strong>{email.trim()}</strong>?
        </p>
        <p className="text-sm text-muted-foreground">
          They'll manage its stories, updates and links straight away. You'll lose access to the newsroom
          dashboard. Your reader account stays as it is.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setConfirming(false)} disabled={busy}>
            Back
          </Button>
          <Button className="flex-1" onClick={transfer} disabled={busy}>
            {busy ? "Transferring…" : "Transfer"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (domainOk) setConfirming(true);
      }}
    >
      <p className="text-sm text-muted-foreground">
        Hand {newsroom.name} over to a colleague. They need a Ledepost account with an email ending in{" "}
        <span className="text-foreground">@{domain}</span>, and must have confirmed it.
      </p>
      <div>
        <Label htmlFor="transfer-email">Colleague's email</Label>
        <Input
          id="transfer-email"
          type="email"
          className="mt-1.5"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={`name@${domain}`}
          autoComplete="off"
        />
        {showDomainHint && <p className="text-xs text-destructive mt-1">The email must end in @{domain}.</p>}
      </div>
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={!domainOk}>
          Continue
        </Button>
      </div>
    </form>
  );
}
