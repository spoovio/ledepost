import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OwnedNewsroom } from "@/components/TransferNewsroom";

/** Final step for deleting an account. Owners are offered a transfer first. */
export default function DeleteAccount({
  ownedNewsroom,
  onTransferFirst,
  onCancel,
}: {
  ownedNewsroom: OwnedNewsroom | null;
  onTransferFirst: () => void;
  onCancel: () => void;
}) {
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("delete-account", { body: { confirm: "DELETE" } });
    if (error || (data as { error?: string } | null)?.error) {
      setBusy(false);
      toast.error((data as { error?: string } | null)?.error ?? "Could not delete your account. Please try again.");
      return;
    }
    await supabase.auth.signOut().catch(() => {});
    try {
      localStorage.removeItem("investigator-user-data");
    } catch {
      /* ignore */
    }
    toast.success("Your account has been deleted");
    navigate("/", { replace: true });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">This permanently deletes:</p>
      <ul className="text-sm list-disc pl-5 space-y-1">
        <li>your account and sign-in</li>
        <li>the newsrooms you follow and the stories you saved</li>
        <li>your public profile and Must-Read list</li>
      </ul>

      {ownedNewsroom && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm space-y-2">
          <p className="flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-destructive" />
            <span>
              You manage <strong>{ownedNewsroom.name}</strong>. If you delete your account, it becomes unclaimed and
              nobody can manage it until someone claims it again.
            </span>
          </p>
          <Button size="sm" variant="outline" onClick={onTransferFirst}>
            Transfer it to a colleague first
          </Button>
        </div>
      )}

      <div>
        <Label htmlFor="delete-confirm">
          Type <span className="font-mono font-semibold">DELETE</span> to confirm
        </Label>
        <Input
          id="delete-confirm"
          className="mt-1.5"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
        />
      </div>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="destructive" className="flex-1" onClick={remove} disabled={typed !== "DELETE" || busy}>
          {busy ? "Deleting…" : "Delete account"}
        </Button>
      </div>
    </div>
  );
}
