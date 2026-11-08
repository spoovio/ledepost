import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * The address if it's an http(s) web link, otherwise undefined. Use it for any
 * link that comes from the database, so a `javascript:` or `data:` link can
 * never run code on ledepost.com.
 */
export function safeUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Adds utm_source to a story link. Returns "" for anything that isn't an http(s) link. */
export function addUtm(url: string, source: string): string {
  const safe = safeUrl(url);
  if (!safe) return "";
  const u = new URL(safe);
  // Always set our utm_source so click attribution is reliable, even if
  // the publisher already appended their own utm_source upstream.
  u.searchParams.set("utm_source", source);
  return u.toString();
}

// Format a date as dd/mm/yyyy across the app.
export function formatDate(input: string | number | Date): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
