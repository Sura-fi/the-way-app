// ── The yearly Bible reading plan (reference data) ──
// The plan ships with the app (src/data/biblePlan2019.json), so today's reading
// shows even offline. Only "who read which day" lives on the server.
// The server reads the same file (BiblePlanProvider); `npm run check:bible`
// makes sure the two copies never differ.

import planData from "@/data/biblePlan2019.json";
import {
  type CalendarDate,
  dayOfEthiopianYear,
  formatYmd,
  toEthiopian,
  toGregorian,
} from "@/lib/ethiopianCalendar";
import { parseLocalDate } from "@/lib/dates";

export interface PlanRange {
  b: string; // book code, e.g. "GEN"
  f: number; // first chapter
  t: number; // last chapter
}

export interface PlanDay {
  d: number; // plan day 1–366
  m: number; // Ethiopian month 1–13
  md: number; // day of that month
  ch: number; // number of chapters
  r: PlanRange[];
}

interface PlanFile {
  ethYear: number;
  books: Record<string, { am: string; en: string }>;
  days: PlanDay[];
}

const PLAN = planData as PlanFile;

export const PLAN_YEAR = PLAN.ethYear;
export const PLAN_TOTAL_DAYS = PLAN.days.length;

export function getPlanDay(day: number): PlanDay | null {
  return day >= 1 && day <= PLAN.days.length ? PLAN.days[day - 1] : null;
}

/** One line per book: { book: "ኦሪት ዘፀአት", chapters: "32–35" } */
export function readingParts(day: PlanDay, locale: "am" | "en") {
  return day.r.map(({ b, f, t }) => ({
    book: PLAN.books[b]?.[locale] ?? b,
    chapters: f === t ? String(f) : `${f}–${t}`,
  }));
}

/** "ኦሪት ዘፀአት 32–35" / "Exodus 32–35"; several books joined like the server does. */
export function formatReading(day: PlanDay, locale: "am" | "en"): string {
  return readingParts(day, locale)
    .map((p) => `${p.book} ${p.chapters}`)
    .join(locale === "am" ? "፣ " : "; ");
}

/**
 * The plan day for a local date ("YYYY-MM-DD"): 1–366 inside the plan year,
 * 0 before it starts, PLAN_TOTAL_DAYS + 1 after it ends. Mirrors
 * BiblePlanProvider.PlanDayFor on the server.
 */
export function planDayForDate(ymd: string): number {
  const ethiopian = toEthiopian(ymd);
  if (ethiopian.year < PLAN_YEAR) return 0;
  if (ethiopian.year > PLAN_YEAR) return PLAN_TOTAL_DAYS + 1;
  return dayOfEthiopianYear(ethiopian);
}

/** The Ethiopian date of a plan day, e.g. {2019, 3, 4} for day 64. */
export function ethiopianDateOfPlanDay(day: PlanDay): CalendarDate {
  return { year: PLAN_YEAR, month: day.m, day: day.md };
}

/** The Gregorian date of a plan day as a local Date (for formatting). */
export function gregorianDateOfPlanDay(day: PlanDay): Date {
  return parseLocalDate(formatYmd(toGregorian(ethiopianDateOfPlanDay(day))));
}

/** The plan days in an Ethiopian month (30, or 5–6 for Pagume). */
export function planDaysOfMonth(month: number): PlanDay[] {
  return PLAN.days.filter((day) => day.m === month);
}

/** Months 1–13 that have plan days. */
export const PLAN_MONTHS = Array.from(new Set(PLAN.days.map((day) => day.m)));
