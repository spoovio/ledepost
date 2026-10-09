import type { SVGProps } from "react";
import { Linkedin } from "lucide-react";
import {
  siInstagram,
  siFacebook,
  siX,
  siBluesky,
  siTiktok,
  siYoutube,
  siSpotify,
  siApplepodcasts,
} from "simple-icons";

// Keys must match public.valid_social_links() in the database.
export const SOCIAL_PLATFORMS = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/…", icon: siInstagram },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/…", icon: siFacebook },
  { key: "x", label: "X", placeholder: "https://x.com/…", icon: siX },
  { key: "bluesky", label: "Bluesky", placeholder: "https://bsky.app/profile/…", icon: siBluesky },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@…", icon: siTiktok },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@…", icon: siYoutube },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/…", icon: null },
  { key: "spotify", label: "Spotify", placeholder: "https://open.spotify.com/show/…", icon: siSpotify },
  { key: "apple_podcasts", label: "Apple Podcasts", placeholder: "https://podcasts.apple.com/…", icon: siApplepodcasts },
] as const;

export type SocialKey = (typeof SOCIAL_PLATFORMS)[number]["key"];
export type SocialLinks = Partial<Record<SocialKey, string>>;

/** Only plain https links are accepted (the database enforces the same rule). */
export function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/i.test(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Reads the jsonb column safely, dropping anything unexpected. */
export function parseSocialLinks(raw: unknown): SocialLinks {
  const out: SocialLinks = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const p of SOCIAL_PLATFORMS) {
    const v = (raw as Record<string, unknown>)[p.key];
    if (typeof v === "string" && isHttpsUrl(v)) out[p.key] = v;
  }
  return out;
}

export function SocialIcon({ platform, ...props }: { platform: (typeof SOCIAL_PLATFORMS)[number] } & SVGProps<SVGSVGElement>) {
  if (!platform.icon) return <Linkedin {...props} />;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d={platform.icon.path} />
    </svg>
  );
}
