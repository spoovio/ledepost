import { useEffect, useState } from "react";
import { PROTO_BANNER_EVENT, isPrototypeBannerVisible } from "@/components/PrototypeBanner";

export function usePrototypeBanner() {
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

  return visible;
}
