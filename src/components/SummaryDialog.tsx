import { ExternalLink, Loader2, Lock, Share2, Languages, Star } from "lucide-react";
import { useMustReads } from "@/hooks/useMustReads";
import { addUtm, formatDate } from "@/lib/utils";
import { Link, useNavigate } from "react-router-dom";
import { Story, useFeedData } from "@/hooks/useFeedData";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getAutoTranslateTarget, translate, getTranslationDisclaimer } from "@/lib/translate";

const handleShare = async (story: Story) => {
  const url = addUtm(story.url, "ledepost");
  if (!url) {
    toast.error("No publisher link available");
    return;
  }
  try {
    if (navigator.share) {
      await navigator.share({ title: story.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Publisher link copied");
    }
  } catch (e) {
    if ((e as DOMException)?.name !== "AbortError") {
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Publisher link copied");
      } catch {
        toast.error("Could not share link");
      }
    }
  }
};

interface Props {
  story: Story | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SummaryDialog({ story, open, onOpenChange }: Props) {
  const { newsrooms } = useFeedData();
  const mustReads = useMustReads();
  const [translated, setTranslated] = useState(false);
  const [translatedTitle, setTranslatedTitle] = useState<string | null>(null);
  const [translatedSummary, setTranslatedSummary] = useState<string | null>(null);
  const [sourceLang, setSourceLang] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState<string>(() => localStorage.getItem("investigator-language") || "en");
  const [loading, setLoading] = useState(false);

  // Reset when story changes
  useEffect(() => {
    setTranslated(false);
    setTranslatedTitle(null);
    setTranslatedSummary(null);
  }, [story?.id]);

  // Auto-translate on open if user enabled default translation
  useEffect(() => {
    if (!open || !story) return;
    const target = getAutoTranslateTarget();
    if (!target || translatedTitle) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setTargetLang(target);
        const [t, s] = await Promise.all([
          translate(story.title, target),
          translate(story.summary, target),
        ]);
        if (cancelled) return;
        setTranslatedTitle(t.text);
        setTranslatedSummary(s.text);
        setSourceLang(t.source || s.source || null);
        setTranslated(true);
      } catch {
        // silent
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, story?.id]);

  const { user } = useAuth();
  const navigate = useNavigate();

  if (!story) return null;
  const newsroom = newsrooms.find((n) => n.id === story.newsroomId);
  const dateStr = formatDate(story.publishedAt);

  const handleToggleTranslate = async () => {
    if (!user) {
      toast.info("Sign in to translate");
      const here = window.location.pathname + window.location.search;
      navigate(`/auth?redirect=${encodeURIComponent(here)}`);
      return;
    }
    if (translated) {
      setTranslated(false);
      return;
    }
    const target = localStorage.getItem("investigator-language") || "en";
    setTargetLang(target);
    if (translatedSummary && translatedTitle) {
      setTranslated(true);
      return;
    }
    try {
      setLoading(true);
      const [t, s] = await Promise.all([
        translate(story.title, target),
        translate(story.summary, target),
      ]);
      setTranslatedTitle(t.text);
      setTranslatedSummary(s.text);
      setSourceLang(t.source || s.source || null);
      setTranslated(true);
    } catch (e) {
      toast.error("Translation failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto bg-card border-border font-mono rounded-none">
        <DialogHeader className="text-left">
          <span className="text-[10px] tracking-[0.25em] uppercase text-primary mb-1">
            {newsroom && (
              <>
                <Link to={`/newsroom/${newsroom.id}`} className="hover:underline">
                  [ {newsroom.name} ]
                </Link>
                {' '}·{' '}
              </>
            )}
            {dateStr}
          </span>
          <DialogTitle className="font-heading font-semibold text-lg leading-tight text-foreground text-left">
            {translated && translatedTitle ? translatedTitle : story.title}
          </DialogTitle>
        </DialogHeader>

        <p className="font-body text-[16px] text-foreground/80 leading-snug mt-2">
          {translated && translatedSummary ? translatedSummary : story.summary}
        </p>
        {translated && sourceLang && sourceLang.split("-")[0] !== targetLang.split("-")[0] && (
          <p className="text-[10px] tracking-[0.1em] text-muted-foreground/80 mt-2">
            {getTranslationDisclaimer(targetLang)}
          </p>
        )}


        <div className="flex items-center gap-2 mt-5">
          <a href={addUtm(story.url, "ledepost")} target="_blank" rel="noopener noreferrer" className="flex-1">
            <Button className="w-full gap-1.5 font-mono text-[11px] tracking-[0.15em] uppercase rounded-none h-10">
              Read full story <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </a>
          <Button
            variant="outline"
            size="icon"
            onClick={handleToggleTranslate}
            disabled={loading}
            className={`rounded-none h-10 w-10 border-border ${translated ? "border-primary text-primary" : ""}`}
            aria-label="Translate summary"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => mustReads.toggle(story.id)}
            className={`rounded-none h-10 w-10 border-border ${mustReads.isMustRead(story.id) ? "border-primary text-primary" : ""}`}
            aria-label={mustReads.isMustRead(story.id) ? "Remove from your Must-Read list" : "Add to your Must-Read list"}
            aria-pressed={mustReads.isMustRead(story.id)}
            title={mustReads.isMustRead(story.id) ? "In your Must-Read list" : "Add to your Must-Read list"}
          >
            <Star className={`w-4 h-4 ${mustReads.isMustRead(story.id) ? "fill-primary" : ""}`} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => handleShare(story)}
            className="rounded-none h-10 w-10 border-border"
            aria-label="Share publisher link"
          >
            <Share2 className="w-4 h-4" />
          </Button>
        </div>
        {newsroom?.isPaywalled && (
          <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] tracking-[0.25em] uppercase text-muted-foreground">
            <Lock className="w-3 h-3" /> Article behind a paywall
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
