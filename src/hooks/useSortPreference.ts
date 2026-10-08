import { useEffect, useState } from "react";

export type SortMode = "random" | "newest";

const KEY = "investigator-feed-sort";
const EVENT = "investigator-feed-sort-change";

export function getSortPreference(): SortMode {
  if (typeof window === "undefined") return "newest";
  const v = localStorage.getItem(KEY);
  if (v === "random") return "random";
  return "newest";
}

export function setSortPreference(mode: SortMode) {
  localStorage.setItem(KEY, mode);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: mode }));
}

export function useSortPreference(): [SortMode, (m: SortMode) => void] {
  const [mode, setMode] = useState<SortMode>(getSortPreference);
  useEffect(() => {
    const handler = () => setMode(getSortPreference());
    window.addEventListener(EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return [mode, setSortPreference];
}
