// Stories older than this are deleted every night by public.delete_old_stories()
// (see supabase/migrations/20260529104617_*.sql). Keep the two in sync.
export const RETENTION_MONTHS = 3;

export const RETENTION_NOTE =
  "Ledepost keeps stories from the last 3 months. Older stories are removed automatically.";

export function oldestKeptDate(): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - RETENTION_MONTHS);
  d.setHours(0, 0, 0, 0);
  return d;
}

// For the date-range calendars: no future days, nothing older than the retention window.
export function isOutsideRetention(date: Date): boolean {
  return date > new Date() || date < oldestKeptDate();
}
