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

/** Parses "YYYY-MM-DD" as a LOCAL date at midnight. */
/** "07:00" → "7:00 AM" / "7:00 ጥዋት" (falls back to "07:00" where Intl can't). */
export function formatClock(hhmm: string, locale: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  try {
    return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(2000, 0, 1, h, m));
  } catch {
    return hhmm;
  }
}

export function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}
