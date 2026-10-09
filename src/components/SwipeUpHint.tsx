import { ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";

const KEY = "ledepost-swipe-hint-seen";

export default function SwipeUpHint({ enabled }: { enabled: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(KEY)) return;
    setVisible(true);
  }, [enabled]);

  useEffect(() => {
    if (!visible) return;
    const dismiss = () => {
      sessionStorage.setItem(KEY, "1");
      setVisible(false);
    };
    const el = document.querySelector("[data-feed-scroll]") as HTMLElement | null;
    el?.addEventListener("scroll", dismiss, { once: true, passive: true });
    window.addEventListener("touchmove", dismiss, { once: true, passive: true });
    window.addEventListener("wheel", dismiss, { once: true, passive: true });
    const t = setTimeout(dismiss, 8000);
    return () => {
      el?.removeEventListener("scroll", dismiss);
      window.removeEventListener("touchmove", dismiss);
      window.removeEventListener("wheel", dismiss);
      clearTimeout(t);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-28 z-40 pointer-events-none flex flex-col items-center gap-1 animate-in fade-in duration-300">
      <div className="animate-hint-bounce bg-background/85 backdrop-blur-sm border border-primary/60 px-3 py-2 flex flex-col items-center gap-0.5">
        <ChevronUp className="w-5 h-5 text-primary" />
        <span className="text-[9px] tracking-[0.25em] uppercase text-primary">Swipe up</span>
      </div>
      <span className="text-[9px] tracking-[0.2em] uppercase text-foreground/70 bg-background/70 backdrop-blur-sm px-2 py-0.5">
        Next story
      </span>
    </div>
  );
}
