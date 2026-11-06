/** Lower-cases and strips accents, so "Ερευνα" finds "Έρευνα" and "credito" finds "crédito". */
export function normalizeForSearch(s: string): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase();
}

/** True when every word of the query appears somewhere in the given texts. */
export function matchesSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeForSearch(texts.filter(Boolean).join(" "));
  return words.every((w) => haystack.includes(w));
}
