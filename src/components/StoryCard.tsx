import { Bookmark, UserPlus, UserCheck, Loader2, Lock, Share2, Languages, Star } from "lucide-react";
import { useMustReads } from "@/hooks/useMustReads";
import { Link } from "react-router-dom";
import { Story } from "@/hooks/useFeedData";
import { useFeedData } from "@/hooks/useFeedData";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { addUtm, formatDate } from "@/lib/utils";
import SummaryDialog from "./SummaryDialog";

import NextUpdateCountdown from "./NextUpdateCountdown";
import { getAutoTranslateTarget, translate, getTranslationDisclaimer } from "@/lib/translate";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

interface StoryCardProps {
  story: Story;
  isBookmarked: boolean;
  isFollowing: boolean;
  onBookmark: () => void;
  onFollow: () => void;
  priority?: boolean;
}

export default function StoryCard({ story, isBookmarked, isFollowing, onBookmark, onFollow, priority = false }: StoryCardProps) {
  const { newsrooms } = useFeedData();
  const mustReads = useMustReads();
  const { user } = useAuth();
  const navigate = useNavigate();
  const newsroom = newsrooms.find((n) => n.id === story.newsroomId);
  const [translated, setTranslated] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatedTitle, setTranslatedTitle] = useState<string | null>(null);
  const [translatedSummary, setTranslatedSummary] = useState<string | null>(null);
  const [sourceLang, setSourceLang] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState<string>(() => localStorage.getItem("investigator-language") || "en");
  const [imageFailed, setImageFailed] = useState(false);
  const [proxyAttempted, setProxyAttempted] = useState(false);
  const [imgSrc, setImgSrc] = useState(story.featuredImage);

  useEffect(() => {
    setImgSrc(story.featuredImage);
    setProxyAttempted(false);
    setImageFailed(false);
  }, [story.featuredImage]);

  const handleImgError = () => {
    if (!proxyAttempted && story.featuredImage) {
      setProxyAttempted(true);
      // wsrv.nl re-fetches the image server-side, bypassing hotlink/referer protection
      // and transcodes webp/avif if the browser can't render them.
      setImgSrc(`https://wsrv.nl/?url=${encodeURIComponent(story.featuredImage)}&output=jpg`);
      return;
    }
    setImageFailed(true);
  };

  const dateStr = formatDate(story.publishedAt);

  useEffect(() => {
    if (!user) return;
    const target = getAutoTranslateTarget();
    if (!target || translatedTitle) return;
    let cancelled = false;
    (async () => {
      try {
        setTranslating(true);
        setTargetLang(target);
        const [t, s] = await Promise.all([translate(story.title, target), translate(story.summary, target)]);
        if (cancelled) return;
        setTranslatedTitle(t.text);
        setTranslatedSummary(s.text);
        setSourceLang(t.source || s.source || null);
        setTranslated(true);
      } catch {
        // silent
      } finally {
        if (!cancelled) setTranslating(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [story.id, user]);

  const handleToggleTranslate = async () => {
    if (!user) {
      toast("Sign in to translate stories", { action: { label: "Sign in", onClick: () => navigate("/auth") } });
      return;
    }
    if (translated) {
      setTranslated(false);
      return;
    }
    const target = localStorage.getItem("investigator-language") || "en";
    setTargetLang(target);
    if (translatedTitle && translatedSummary) {
      setTranslated(true);
      return;
    }
    try {
      setTranslating(true);
      const [t, s] = await Promise.all([translate(story.title, target), translate(story.summary, target)]);
      setTranslatedTitle(t.text);
      setTranslatedSummary(s.text);
      setSourceLang(t.source || s.source || null);
      setTranslated(true);
    } catch {
      toast.error("Translation failed. Try again.");
    } finally {
      setTranslating(false);
    }
  };

  const displayTitle = translated && translatedTitle ? translatedTitle : story.title;
  const displaySummary = translated && translatedSummary ? translatedSummary : story.summary;

  return (
    <>
      <div className="snap-start snap-always h-[100dvh] w-full relative bg-background flex flex-col">
        {/* Top meta strip — app name + BETA */}
        <div className="relative z-20 px-5 pt-3 pb-2 border-b border-border/60">
          <div className="flex items-center gap-2">
            <span className="font-brand font-normal text-sm text-primary">Ledepost</span>
            <span className="font-mono text-[9px] tracking-[0.2em] uppercase px-1.5 py-0.5 border border-primary/60 text-primary">
              BETA VERSION
            </span>
          </div>
          <NextUpdateCountdown className="block mt-1" />
        </div>

        {/* Featured image block — fills remaining space above content */}
        <div className="relative w-full flex-1 min-h-0 overflow-hidden bg-secondary">
          {imgSrc && !imageFailed ? (
            <img
              src={imgSrc}
              alt={story.title}
              onError={handleImgError}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              referrerPolicy="no-referrer"
              {...({ fetchpriority: priority ? "high" : "low" } as any)}
              className="absolute inset-0 w-full h-full object-cover grayscale-[15%] contrast-[1.05]"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[repeating-linear-gradient(45deg,hsl(var(--secondary)),hsl(var(--secondary))_10px,hsl(var(--muted))_10px,hsl(var(--muted))_20px)]">
              <div className="bg-background/85 backdrop-blur-sm border border-border px-4 py-3 max-w-[80%] text-center">
                <div className="font-brand font-normal text-sm text-primary mb-1">Ledepost</div>
                <div className="text-[11px] tracking-[0.15em] uppercase text-foreground/80">No image</div>
                <div className="text-[10px] text-muted-foreground mt-1 normal-case tracking-normal">
                  Featured image could not be fetched
                </div>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-background/0 via-background/0 to-background" />
          {/* Date badge */}
          <div className="absolute top-3 left-3 bg-background/85 backdrop-blur-sm px-2.5 py-1 border border-border flex items-center justify-center">
            <span className="text-[10px] tracking-[0.2em] text-foreground" style={{ marginRight: "-0.2em" }}>
              {dateStr}
            </span>
          </div>
          {/* Newsroom name — clickable */}
          {newsroom && (
            <Link
              to={`/newsroom/${newsroom.id}`}
              className="absolute bottom-3 left-3 bg-background/85 backdrop-blur-sm px-2.5 py-1 border border-border hover:border-primary transition-colors flex items-center justify-center gap-1.5"
            >
              <span className="text-[10px] tracking-[0.2em] uppercase text-primary" style={{ marginRight: "-0.2em" }}>
                {newsroom.name}
              </span>
              {newsroom.isPaywalled && <Lock className="w-3 h-3 text-primary" aria-label="Paywalled" />}
            </Link>
          )}
        </div>

        {/* Content area — packed just above the OPEN button */}
        <div className="relative z-10 px-5 pt-4 pr-24 pb-24 flex flex-col">
          <h2
            onClick={() => setShowPopup(true)}
            className="font-heading font-semibold text-[22px] leading-[1.15] tracking-tight text-foreground mb-3 cursor-pointer hover:text-primary transition-colors"
          >
            {displayTitle}
          </h2>
          <p className="font-body text-[16px] text-foreground/70 leading-snug mb-3 line-clamp-4">{displaySummary}</p>
          {translated && sourceLang && sourceLang.split("-")[0] !== targetLang.split("-")[0] && (
            <p className="text-[10px] tracking-[0.1em] text-muted-foreground/80 mb-3">
              {getTranslationDisclaimer(targetLang)}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="gap-1.5 font-mono text-[11px] tracking-[0.15em] uppercase bg-primary text-primary-foreground hover:bg-primary/90 rounded-none h-9 px-4"
              onClick={() => setShowPopup(true)}
            >
              Open ▸
            </Button>
            <div className="flex-1 border-b border-dashed border-border/60" />
          </div>
        </div>

        {/* Right action rail — anchored above bottom nav, aligned with content */}
        <div className="absolute right-3 bottom-24 z-20 flex flex-col items-center gap-5">
          <ActionBtn
            label={isFollowing ? "FOLLOWING" : "FOLLOW"}
            active={isFollowing}
            onClick={onFollow}
            Icon={isFollowing ? UserCheck : UserPlus}
          />
          <ActionBtn label="SAVE" active={isBookmarked} onClick={onBookmark} Icon={Bookmark} fill />
          <ActionBtn
            label="MUST-READ"
            active={mustReads.isMustRead(story.id)}
            onClick={() => mustReads.toggle(story.id)}
            Icon={Star}
            fill
          />
          <ActionBtn
            label="SHARE"
            active={false}
            onClick={async () => {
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
            }}
            Icon={Share2}
          />
          <ActionBtn
            label={translated ? "ORIGINAL" : "TRANSLATE"}
            active={translated}
            onClick={handleToggleTranslate}
            Icon={translating ? Loader2 : Languages}
            spin={translating}
          />
        </div>
      </div>

      <SummaryDialog story={story} open={showPopup} onOpenChange={setShowPopup} />
    </>
  );
}

function ActionBtn({
  label,
  active,
  onClick,
  Icon,
  fill = false,
  spin = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  Icon: React.ComponentType<{ className?: string }>;
  fill?: boolean;
  spin?: boolean;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1">
      <div className="transition-transform duration-150 active:scale-125">
        <Icon
          className={`w-6 h-6 ${spin ? "animate-spin" : ""} ${
            active ? `${fill ? "fill-primary" : ""} text-primary` : "text-foreground/80"
          }`}
        />
      </div>
      <span className="text-[9px] tracking-[0.15em] text-foreground/60">{label}</span>
    </button>
  );
}
