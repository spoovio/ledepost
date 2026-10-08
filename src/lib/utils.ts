import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function addUtm(url: string, source: string): string {
  try {
    const u = new URL(url);
    // Always set our utm_source so click attribution is reliable, even if
    // the publisher already appended their own utm_source upstream.
    u.searchParams.set("utm_source", source);
    return u.toString();
  } catch {
    // Fallback for non-absolute URLs: append manually.
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}utm_source=${encodeURIComponent(source)}`;
  }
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
