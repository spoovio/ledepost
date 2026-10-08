import { useEffect, useState } from "react";
import { X } from "lucide-react";

const DISMISS_KEY = "ledepost-proto-banner-dismissed-v1";
export const PROTO_BANNER_EVENT = "ledepost:proto-banner-change";
export const OPEN_WELCOME_EVENT = "ledepost:open-welcome";

export function dismissPrototypeBanner() {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {}
  window.dispatchEvent(new CustomEvent(PROTO_BANNER_EVENT, { detail: { visible: false } }));
}

export function isPrototypeBannerVisible() {
  try {
    return !localStorage.getItem(DISMISS_KEY);
  } catch {
    return true;
  }
}

export default function PrototypeBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(isPrototypeBannerVisible());
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail.visible === "boolean") setVisible(detail.visible);
    };
    window.addEventListener(PROTO_BANNER_EVENT, onChange);
    return () => window.removeEventListener(PROTO_BANNER_EVENT, onChange);
  }, []);

  if (!visible) return null;

  return (
    <div className="hidden lg:flex fixed top-0 left-0 right-0 z-50 h-8 items-center justify-center gap-3 bg-primary text-primary-foreground px-6 font-mono text-[11px] tracking-[0.15em] uppercase">
      <span>
        We are currently in prototype phase. Sign-ups are capped at 100 readers.{" "}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_WELCOME_EVENT))}
          className="underline underline-offset-2 hover:opacity-80"
        >
          Read more &gt;
        </button>
      </span>
      <button
        type="button"
        onClick={dismissPrototypeBanner}
        aria-label="Dismiss prototype notice"
        className="absolute right-3 top-1/2 -translate-y-1/2 opacity-80 hover:opacity-100"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
