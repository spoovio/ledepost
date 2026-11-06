/** How many other stories must appear before the same newsroom shows up again. */
export const NEWSROOM_GAP = 6;

/** Unbiased Fisher-Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Keeps the given order as far as possible, but a newsroom can't reappear
 * within `gap` positions of its previous story: a story that would break the
 * rule slides down to the first slot where it fits. Nothing is dropped.
 * With `gap` or fewer newsrooms in the list the rule can't be met, so the
 * list is returned untouched.
 */
export function spaceByNewsroom<T extends { newsroomId: string }>(
  items: readonly T[],
  gap: number = NEWSROOM_GAP
): T[] {
  if (items.length < 2 || gap < 1) return [...items];
  if (new Set(items.map((s) => s.newsroomId)).size <= gap) return [...items];

  const pending = [...items];
  const result: T[] = [];
  while (pending.length > 0) {
    const recent = new Set(result.slice(-gap).map((s) => s.newsroomId));
    let idx = pending.findIndex((s) => !recent.has(s.newsroomId));
    if (idx === -1) idx = 0;
    result.push(pending.splice(idx, 1)[0]);
  }
  return result;
}

/**
 * Random order that doesn't favour frequent publishers: every round visits each
 * newsroom once (in random order) and picks one of its stories at random, then
 * the result is spaced so a newsroom isn't repeated back to back.
 */
export function fairShuffle<T extends { newsroomId: string }>(
  items: readonly T[],
  gap: number = NEWSROOM_GAP
): T[] {
  const groups = new Map<string, T[]>();
  for (const s of shuffle(items)) {
    const g = groups.get(s.newsroomId);
    if (g) g.push(s);
    else groups.set(s.newsroomId, [s]);
  }
  const queues = [...groups.values()];
  const out: T[] = [];
  while (queues.some((q) => q.length > 0)) {
    for (const q of shuffle(queues)) {
      const next = q.pop();
      if (next) out.push(next);
    }
  }
  return spaceByNewsroom(out, gap);
}
