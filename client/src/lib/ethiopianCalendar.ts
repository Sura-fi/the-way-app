// ── Ethiopian ⇄ Gregorian calendar ──────────────
// The Ethiopian calendar has 13 months: 12 months of 30 days, then Pagume with
// 5 days (6 in a leap year). A year is a leap year when year % 4 === 3, e.g.
// 2019 E.C. (it has Pagume 6). The new year (Meskerem 1) falls on 11 Sep, or
// 12 Sep in the year after an Ethiopian leap year.
//
// How the conversion works: both calendars are mapped to the Julian Day Number
// (JDN), one continuous count of days used by astronomers. Converting is then
// "Ethiopian → JDN → Gregorian" and back, with no special cases per month.
//
// Dates are handled as plain {year, month, day} numbers (never via a time zone)
// so a date can't shift by one day because of where the phone is.
// The server has the same logic in Services/EthiopianCalendar.cs; keep them in sync.

export interface CalendarDate {
  year: number;
  month: number; // Gregorian 1–12, Ethiopian 1–13
  day: number;
}

export const ETHIOPIAN_MONTHS = {
  am: ["መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"],
  en: ["Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit", "Megabit", "Miyazya", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume"],
} as const;

// JDN of the day before the Ethiopian era begins (Amete Mihret epoch, minus 365).
const ETHIOPIAN_EPOCH_OFFSET = 1723856;

export function isEthiopianLeapYear(year: number): boolean {
  return year % 4 === 3;
}

export function daysInEthiopianMonth(year: number, month: number): number {
  if (month < 13) return 30;
  return isEthiopianLeapYear(year) ? 6 : 5;
}

export function isValidEthiopianDate({ year, month, day }: CalendarDate): boolean {
  return (
    Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day) &&
    month >= 1 && month <= 13 && day >= 1 && day <= daysInEthiopianMonth(year, month)
  );
}

// ── Julian Day Number conversions ───────────────
export function gregorianToJdn({ year, month, day }: CalendarDate): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day + Math.floor((153 * m + 2) / 5) + 365 * y +
    Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
  );
}

export function jdnToGregorian(jdn: number): CalendarDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

export function ethiopianToJdn({ year, month, day }: CalendarDate): number {
  return (
    ETHIOPIAN_EPOCH_OFFSET + 365 + 365 * (year - 1) + Math.floor(year / 4) +
    30 * month + day - 31
  );
}

export function jdnToEthiopian(jdn: number): CalendarDate {
  const daysSinceEpoch = jdn - ETHIOPIAN_EPOCH_OFFSET;
  const r = ((daysSinceEpoch % 1461) + 1461) % 1461; // position inside the 4-year cycle
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year: 4 * Math.floor(daysSinceEpoch / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

// ── Friendly helpers ────────────────────────────
/** Parses "YYYY-MM-DD" (the format the app uses for log dates). */
export function parseYmd(ymd: string): CalendarDate {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year, month, day };
}

export function formatYmd({ year, month, day }: CalendarDate): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Gregorian ("YYYY-MM-DD", a Date in the phone's local time, or {y,m,d}) → Ethiopian. */
export function toEthiopian(input: string | Date | CalendarDate): CalendarDate {
  const g =
    typeof input === "string"
      ? parseYmd(input)
      : input instanceof Date
      ? { year: input.getFullYear(), month: input.getMonth() + 1, day: input.getDate() }
      : input;
  return jdnToEthiopian(gregorianToJdn(g));
}

/** Ethiopian → Gregorian. Throws on impossible dates such as Pagume 6 in a non-leap year. */
export function toGregorian(ethiopian: CalendarDate): CalendarDate {
  if (!isValidEthiopianDate(ethiopian)) {
    throw new RangeError(`Invalid Ethiopian date ${ethiopian.year}-${ethiopian.month}-${ethiopian.day}`);
  }
  return jdnToGregorian(ethiopianToJdn(ethiopian));
}

/** Day number inside the Ethiopian year: Meskerem 1 = 1 … Pagume 6 = 366. Used by the Bible plan. */
export function dayOfEthiopianYear({ month, day }: CalendarDate): number {
  return (month - 1) * 30 + day;
}

/** "ኅዳር 1, 2019" / "Hidar 1, 2019" */
export function formatEthiopian(date: CalendarDate, locale: "am" | "en", withYear = true): string {
  const name = ETHIOPIAN_MONTHS[locale][date.month - 1];
  return withYear ? `${name} ${date.day}, ${date.year}` : `${name} ${date.day}`;
}
