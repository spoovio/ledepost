export const USERNAME_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 160;

export interface PublicProfile {
  user_id: string;
  username: string;
  display_name: string;
  bio: string | null;
  is_public: boolean;
}

/** "Anastasia Tzanatou" → "anastasia-tzanatou" (Greek and accents transliterated). */
export function slugifyUsername(input: string): string {
  const greek: Record<string, string> = {
    α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m",
    ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "y", φ: "f", χ: "ch", ψ: "ps", ω: "o",
  };
  const base = input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split("")
    .map((c) => greek[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  return base;
}

export function randomReaderUsername(): string {
  return `reader-${Math.floor(1000 + Math.random() * 9000)}`;
}

/** Suggest a public name and username from the private account name, never from the email. */
export function suggestPublicProfile(fullName: string | null | undefined, email: string | null | undefined) {
  const name = (fullName ?? "").trim();
  const emailLocal = (email ?? "").split("@")[0]?.toLowerCase() ?? "";
  const looksLikeEmail = !name || name.toLowerCase() === emailLocal || name.includes("@");
  const display_name = looksLikeEmail ? "Ledepost reader" : name.slice(0, DISPLAY_NAME_MAX);
  const slug = looksLikeEmail ? "" : slugifyUsername(name);
  const username = USERNAME_RE.test(slug) ? slug : randomReaderUsername();
  return { display_name, username };
}

export function publicProfileUrl(username: string): string {
  return `${window.location.origin}/u/${username}`;
}
