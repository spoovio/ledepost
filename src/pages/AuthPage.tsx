import { useEffect, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";

export default function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const bannerVisible = usePrototypeBanner();
  const [isNewsroom, setIsNewsroom] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentVerification, setSentVerification] = useState(false);
  const [readerFull, setReaderFull] = useState(false);
  const [readerCount, setReaderCount] = useState<number | null>(null);
  const [readerLimit, setReaderLimit] = useState<number | null>(null);
  const [waitlisted, setWaitlisted] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate(redirectTo, { replace: true });
  }, [user, loading, navigate, redirectTo]);

  useEffect(() => {
    supabase.rpc("reader_signup_status").then(({ data }) => {
      if (data && typeof data === "object") {
        const d = data as { count: number; limit: number; full: boolean };
        setReaderCount(d.count);
        setReaderLimit(d.limit);
        setReaderFull(!!d.full);
      }
    });
  }, []);

  const onWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase
        .from("signup_waitlist")
        .insert({ email: email.trim().toLowerCase(), source: "auth_page" });
      if (error && !error.message.toLowerCase().includes("duplicate")) throw error;
      setWaitlisted(true);
      toast.success("You're on the waitlist. We'll be in touch.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not add to waitlist");
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const trimmedEmail = email.trim().toLowerCase();
      const isSignup = mode === "signup";

      if (isSignup) {
        if (!isNewsroom && readerFull) {
          toast.error("Reader signups are full. Join the waitlist instead.");
          return;
        }
        if (password.length < 8) {
          toast.error("Password must be at least 8 characters.");
          return;
        }
        const accountType = isNewsroom ? "newsroom" : "reader";
        const postAuthRedirect = isNewsroom ? "/claim" : redirectTo;
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${postAuthRedirect}`,
            data: {
              full_name: displayName || trimmedEmail.split("@")[0],
              account_type: accountType,
              post_auth_redirect: postAuthRedirect,
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Account created");
        } else {
          setSentVerification(true);
          toast.success("Check your inbox to verify your email.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        toast.success("Signed in");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const onForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("Password reset email sent. Check your inbox.");
      setForgotOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not send reset email");
    } finally {
      setForgotBusy(false);
    }
  };

  const showWaitlistForm = mode === "signup" && !isNewsroom && readerFull;

  if (loading || user) {
    return (
      <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center gap-3 text-muted-foreground font-mono">
        <div className="flex gap-1.5">
          <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "0ms" }} />
          <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "150ms" }} />
          <span className="w-2 h-2 bg-primary animate-pulse" style={{ animationDelay: "300ms" }} />
        </div>
        <span className="text-[10px] tracking-[0.3em] uppercase">Loading</span>
      </div>
    );
  }

  return (
    <div className={cn("min-h-[100dvh] bg-background flex flex-col px-5 pb-24", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="flex items-center justify-between pt-6 mb-10">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <span className="font-brand font-normal text-lg">Ledepost</span>
      </div>

      <div className="max-w-sm w-full mx-auto">
        <div className="mb-8">
          <span className="text-[10px] tracking-[0.25em] uppercase text-primary">
            [ {mode === "signin" ? "SIGN IN" : isNewsroom ? "NEWSROOM SIGN UP" : "SIGN UP"} ]
          </span>
          <h1 className="font-heading font-bold text-2xl mt-2">
            {mode === "signin" ? "Welcome to Ledepost" : isNewsroom ? "Claim your newsroom" : "Create account"}
          </h1>
          <p className="text-xs text-muted-foreground mt-2">
            {mode === "signup"
              ? "Create a password and verify your email to get started."
              : "Sign in with your email and password."}
          </p>
        </div>

        {mode === "signup" && (
          <div className="mb-5 flex rounded-md border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => setIsNewsroom(false)}
              className={`flex-1 py-2 text-xs uppercase tracking-wider ${!isNewsroom ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              I'm a reader
            </button>
            <button
              type="button"
              onClick={() => setIsNewsroom(true)}
              className={`flex-1 py-2 text-xs uppercase tracking-wider ${isNewsroom ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              I'm a newsroom
            </button>
          </div>
        )}

        {mode === "signup" && isNewsroom && (
          <p className="text-xs text-muted-foreground mb-5">
            Only one account from your newsroom can claim its profile. Other team members should sign up as readers.
          </p>
        )}

        {sentVerification ? (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground border border-border rounded-md p-4">
              We sent a verification link to <span className="text-foreground">{email}</span>.
              <p className="mt-2 text-xs">
                Click the link in the email to verify your account, then come back here to sign in.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSentVerification(false);
                setMode("signin");
              }}
              className="block text-xs text-primary hover:underline"
            >
              Back to sign in
            </button>
          </div>
        ) : forgotOpen ? (
          <form onSubmit={onForgot} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter your email and we'll send you a link to reset your password.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="fpemail">Email</Label>
              <Input id="fpemail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={forgotBusy}>
              {forgotBusy ? "Sending…" : "Send reset link"}
            </Button>
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="block text-xs text-primary hover:underline"
            >
              Back to sign in
            </button>
          </form>
        ) : showWaitlistForm ? (
          waitlisted ? (
            <div className="text-sm text-muted-foreground border border-border rounded-md p-4">
              You're on the waitlist. We'll email you when a reader slot opens up.
            </div>
          ) : (
            <form onSubmit={onWaitlist} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Reader signups are at capacity ({readerCount}/{readerLimit}). Drop your email and we'll let you know
                when a slot opens up.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="wlemail">Email</Label>
                <Input id="wlemail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : "Join waitlist"}
              </Button>
            </form>
          )
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="displayName">{isNewsroom ? "Your name" : "Display name"}</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Doe"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">
                {isNewsroom && mode === "signup" ? "Work email (must match your newsroom domain)" : "Email"}
              </Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "signup" ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 8 characters" : ""}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "signin"
                  ? "Sign in"
                  : isNewsroom
                    ? "Create newsroom account"
                    : "Create account"}
            </Button>
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="block text-xs text-primary hover:underline"
              >
                Forgot your password?
              </button>
            )}
          </form>
        )}

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setWaitlisted(false);
            setSentVerification(false);
            setForgotOpen(false);
          }}
          className="mt-6 w-full text-center text-sm text-muted-foreground hover:text-foreground"
        >
          {mode === "signin" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
