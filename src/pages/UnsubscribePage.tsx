import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type Status = "validating" | "ready" | "confirming" | "done" | "invalid" | "already";

export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [status, setStatus] = useState<Status>("validating");
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`,
          { headers: { apikey: SUPABASE_ANON_KEY } }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStatus("invalid");
          setError(data?.error || "Invalid or expired link.");
          return;
        }
        if (data?.already_unsubscribed) {
          setStatus("already");
          setEmail(data?.email ?? null);
          return;
        }
        setEmail(data?.email ?? null);
        setStatus("ready");
      } catch (e: any) {
        setStatus("invalid");
        setError(e?.message ?? "Network error");
      }
    })();
  }, [token]);

  const confirm = async () => {
    setStatus("confirming");
    const { error } = await supabase.functions.invoke("handle-email-unsubscribe", {
      body: { token },
    });
    if (error) {
      setStatus("invalid");
      setError(error.message);
      return;
    }
    setStatus("done");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-card border border-border rounded-lg p-6 text-center">
        <h1 className="font-heading font-bold text-xl mb-2">Unsubscribe</h1>
        {status === "validating" && <p className="text-sm text-muted-foreground">Checking your link…</p>}
        {status === "ready" && (
          <>
            <p className="text-sm text-foreground/80 mb-4">
              Unsubscribe {email ? <strong>{email}</strong> : "this address"} from Ledepost emails?
            </p>
            <Button onClick={confirm} className="w-full">Confirm unsubscribe</Button>
          </>
        )}
        {status === "confirming" && <p className="text-sm text-muted-foreground">Unsubscribing…</p>}
        {status === "done" && (
          <p className="text-sm text-foreground/80">
            You're unsubscribed{email ? `: ${email}` : ""}. You won't receive further emails.
          </p>
        )}
        {status === "already" && (
          <p className="text-sm text-foreground/80">
            {email ? <strong>{email}</strong> : "This address"} is already unsubscribed.
          </p>
        )}
        {status === "invalid" && (
          <p className="text-sm text-destructive">{error || "This unsubscribe link is invalid or expired."}</p>
        )}
      </div>
    </div>
  );
}
