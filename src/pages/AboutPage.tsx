import { Info, MessageSquare, X } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useState, useRef, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function FeedbackForm({
  onClose,
  className,
}: {
  onClose: () => void;
  className?: string;
}) {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(120, el.scrollHeight)}px`;
  }, [message]);

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    const fromEmail = user?.email ?? email.trim() ?? null;
    const { error } = await supabase.from("feedback").insert({
      user_id: user?.id ?? null,
      email: fromEmail,
      message: message.trim(),
    });
    if (error) {
      setSubmitting(false);
      toast.error(error.message);
      return;
    }
    supabase.functions
      .invoke("send-transactional-email", {
        body: {
          templateName: "feedback-notification",
          idempotencyKey: `feedback-${user?.id ?? "anon"}-${Date.now()}`,
          templateData: {
            message: message.trim(),
            fromEmail: fromEmail ?? "anonymous",
            userId: user?.id ?? null,
            submittedAt: new Date().toISOString(),
          },
        },
      })
      .catch((err) => console.error("feedback email failed", err));
    setSubmitting(false);
    toast.success("Thanks for your feedback!");
    setMessage("");
    setEmail("");
    onClose();
  };

  return (
    <form onSubmit={submitFeedback} className={cn("space-y-3", className)}>
      {!user && (
        <Input
          type="email"
          placeholder="Your email (optional)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      )}
      <Textarea
        ref={textareaRef}
        placeholder="Tell us what's on your mind…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={5}
        className="min-h-[120px] resize-none overflow-hidden"
        required
        autoFocus
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !message.trim()}>
          {submitting ? "Sending…" : "Send feedback"}
        </Button>
      </div>
    </form>
  );
}

export default function AboutPage() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen pb-20 pt-4 lg:pt-20 px-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-primary" />
          <h1 className="font-heading font-bold text-xl">About</h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="gap-1.5"
          aria-label="Send feedback"
        >
          <MessageSquare className="w-4 h-4" /> Feedback
        </Button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] bg-background flex flex-col sm:items-center sm:justify-center sm:p-8">
          <div className="w-full h-full sm:h-auto sm:max-w-md sm:rounded-lg sm:border sm:border-border sm:bg-background flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div>
                <h2 className="font-heading font-bold text-lg">Send feedback</h2>
                <p className="text-sm text-muted-foreground">
                  Bug, idea, or comment — anything helps us improve Ledepost.
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Close feedback"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <FeedbackForm onClose={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}

      <section className="bg-card border border-border rounded-lg p-5 mb-4">
        <div className="flex items-center gap-2 mb-2">
          <h2 className="font-heading font-bold text-lg">Ledepost</h2>
          <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">
            PROTOTYPE
          </span>
        </div>
        <p className="text-sm text-foreground/80">
          Ledepost brings together the investigative stories mainstream media too often miss. Independent newsrooms
          around the world produce extraordinary reporting, but many struggle to reach wider audiences. We bring their
          work in one place and guide you straight to the original outlets for the full story — deeper, sharper, and
          worth your time.
        </p>
      </section>

      <section className="bg-card border border-border rounded-lg p-5 mb-4">
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
          Prototype Notice
        </h2>
        <p className="text-sm text-foreground/80">
          This app is currently in prototype phase. Features may change, and you may encounter bugs or rough edges.
          Translations are machine-translated and accuracy is not guaranteed. Access is currently capped at 100 readers — if
          we're full, you can join the waitlist from the sign-up screen.
        </p>
      </section>

      <section className="bg-card border border-border rounded-lg p-5 mb-4">
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
          What is a lede?
        </h2>
        <p className="text-sm text-foreground/80">
          A lede (pronounced "lead") is the introductory sentence or opening paragraph of a news article or story. It
          is designed to grab the reader's attention and summarize the most essential information.
        </p>
      </section>

      <Tabs defaultValue="readers" className="mb-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="readers">For readers</TabsTrigger>
          <TabsTrigger value="newsrooms">For newsrooms</TabsTrigger>
        </TabsList>

        <TabsContent value="readers" className="mt-3 space-y-4">
          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
              How it works
            </h2>
            <ul className="text-sm text-foreground/80 space-y-2 list-disc pl-4">
              <li>We automatically scrape a curated list of newsrooms and refresh the feed every 6 hours.</li>
              <li>
                Titles, descriptions and images come straight from the original publishers — we do not edit or rewrite
                them.
              </li>
              <li>Translations are machine-generated and may contain inaccuracies.</li>
              <li>
                Each card links to the source article — we strongly encourage you to follow the external link and read
                the full story on the newsroom's own site.
              </li>
            </ul>
          </section>

          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
              Your tools
            </h2>
            <ul className="text-sm text-foreground/80 space-y-2 list-disc pl-4">
              <li>
                <strong>Follow</strong> newsrooms to filter the feed down to the voices you trust.
              </li>
              <li>
                <strong>Save</strong> stories to read later — find them in the Saved tab, alongside your followed
                newsrooms.
              </li>
              <li>
                <strong>Filters</strong> let you narrow by time range, location, and sort order (random or newest first).
              </li>
              <li>Swipe left/right to move between pages, and swipe up/down to browse stories one by one.</li>
              <li>Dead links are detected hourly and removed automatically so your feed stays clean.</li>
            </ul>
          </section>
        </TabsContent>

        <TabsContent value="newsrooms" className="mt-3 space-y-4">
          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
              Claim your newsroom
            </h2>
            <p className="text-sm text-foreground/80 mb-2">
              If your newsroom is already listed (or you'd like it to be), you can claim ownership and manage how your
              work appears on Ledepost.
            </p>
            <ul className="text-sm text-foreground/80 space-y-2 list-disc pl-4">
              <li>
                Sign up with the "I'm a newsroom" option, or upgrade an existing reader account from the Claim page.
              </li>
              <li>
                <strong>Auto-approval</strong> via magic link when your email domain matches your newsroom's website.
              </li>
              <li>Otherwise we'll review the claim manually — one owner per newsroom.</li>
            </ul>
          </section>

          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
              Manage your content
            </h2>
            <ul className="text-sm text-foreground/80 space-y-2 list-disc pl-4">
              <li>
                <strong>Content mode:</strong> choose <em>auto</em> (we keep scraping), <em>manual</em> (only stories
                you add), or <em>both</em>. New newsrooms default to <em>both</em>.
              </li>
              <li>
                <strong>Add stories by URL</strong> — we fetch the metadata and publish instantly. Duplicates are
                detected automatically.
              </li>
              <li>
                <strong>Hide</strong> individual auto-fetched stories you don't want on your profile or in the feed.
              </li>
              <li>
                <strong>Updates tab:</strong> post short text updates (up to 300 characters) on your newsroom profile —
                announcements, calls for tips, behind-the-scenes notes. Currently, updates appear only in your profile.
              </li>
            </ul>
          </section>

          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
              What you get
            </h2>
            <ul className="text-sm text-foreground/80 space-y-2 list-disc pl-4">
              <li>Free distribution to a curated audience of investigative-journalism readers.</li>
              <li>Every story links back to your site — all traffic stays yours.</li>
              <li>Outbound links carry a <code className="text-xs">utm_source=ledepost</code> tag for easy tracking.</li>
              <li>Readers can follow and save your work, increasing repeat visits.</li>
            </ul>
          </section>
        </TabsContent>
      </Tabs>

      <section className="bg-card border border-border rounded-lg p-5">
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">
          The Company
        </h2>
        <p className="text-sm text-foreground/80 mb-3">
          Ledepost is built by Spoovio, a collective of digital creatives and geeks united by a shared passion: our love
          for journalism. Driven by innovation and a knack for storytelling, we live in the intersection of technology,
          creativity, and truth-seeking.
        </p>
        <a
          href="https://spoovio.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-primary font-medium"
        >
          spoovio.com →
        </a>
      </section>
    </div>
  );
}
