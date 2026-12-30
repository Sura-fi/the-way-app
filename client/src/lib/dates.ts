import { formatEthiopianTime, parseClock } from "@/lib/ethiopianClock";

// ── Calendar-date helpers ───────────────────────
// The app identifies a day by "YYYY-MM-DD" in the PHONE'S local time.
// Avoid toISOString() and new Date("2026-11-10") for this: both work in UTC,
// which shifts the date by one day around midnight in Ethiopia (UTC+3).

/** "YYYY-MM-DD" for a Date, using the phone's local time. */
export function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Today's local date as "YYYY-MM-DD". */
export function todayYmd(): string {
  return toLocalYmd(new Date());
}

/** "07:00" → "ጠዋት 1 ሰዓት" / "1:00 morning" (Ethiopian time, see lib/ethiopianClock.ts). */
export function formatClock(hhmm: string, locale: string): string {
  return formatEthiopianTime(parseClock(hhmm), locale);
}

/** Parses "YYYY-MM-DD" as a LOCAL date at midnight. */
export function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}
