import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const ORDER = ["/", "/search", "/saved", "/profile", "/about"];

export default function SwipeNavigator() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const idx = ORDER.indexOf(pathname);
    if (idx === -1) return;

    let startX = 0;
    let startY = 0;
    let startT = 0;
    let tracking = false;

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      // Ignore swipes that start on interactive horizontal-scroll surfaces
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-no-swipe-nav], input, textarea, [role='slider'], [role='dialog']")) {
        tracking = false;
        return;
      }
      startX = t.clientX;
      startY = t.clientY;
      startT = Date.now();
      tracking = true;
    };

    const onEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      const dt = Date.now() - startT;
      if (dt > 600) return;
      if (Math.abs(dx) < 70) return;
      if (Math.abs(dy) > Math.abs(dx) * 0.7) return; // mostly horizontal

      if (dx < 0 && idx < ORDER.length - 1) navigate(ORDER[idx + 1]);
      else if (dx > 0 && idx > 0) navigate(ORDER[idx - 1]);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [pathname, navigate]);

  return null;
}
