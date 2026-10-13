import { useEffect, useState } from "react";

/**
 * Story images come from the newsrooms' own sites and are often 1–3 MB.
 * We ask wsrv.nl (an EU-hosted, open-source image service) for a resized
 * WebP copy instead, which is typically 85–90% smaller. If wsrv.nl fails,
 * we fall back to the original image, then to the "No image" placeholder.
 * See the privacy page for what wsrv.nl can see.
 */
const PROXY = "https://wsrv.nl/";
const WIDTHS = [400, 800, 1200];

export function resizedImageUrl(src: string, width: number): string {
  const params = new URLSearchParams({ url: src, w: String(width), output: "webp", q: "75" });
  // "we" = never enlarge small images.
  return `${PROXY}?${params.toString()}&we`;
}

function isHttpUrl(src: string | null | undefined): src is string {
  return !!src && /^https?:\/\//i.test(src);
}

/** Image props for a story picture, with automatic fallbacks. */
export function useStoryImage(original: string | null | undefined, sizes: string) {
  // 0 = resized copy, 1 = original from the newsroom, 2 = give up (show placeholder)
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [original]);

  if (!isHttpUrl(original) || stage === 2) {
    return { failed: true as const };
  }
  if (stage === 0) {
    return {
      failed: false as const,
      src: resizedImageUrl(original, 800),
      srcSet: WIDTHS.map((w) => `${resizedImageUrl(original, w)} ${w}w`).join(", "),
      sizes,
      onError: () => setStage(1),
    };
  }
  return { failed: false as const, src: original, srcSet: undefined, sizes: undefined, onError: () => setStage(2) };
}
