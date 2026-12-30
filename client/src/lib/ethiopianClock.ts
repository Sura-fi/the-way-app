// ── Ethiopian time ──────────────────────────────
// The Ethiopian clock counts from sunrise and sunset, not from midnight and
// noon: 7:00 AM is 1 o'clock in the morning, 8:00 PM is 2 o'clock in the
// evening. The hour is always 6 behind the clock on the phone, so the part of
// the day is said with it, and AM/PM is never needed.
//
// Only what people READ and CHOOSE is Ethiopian. Times are still kept and sent
// as before: "HH:mm" on the 24-hour clock, or a UTC moment.
//
// Both languages use it. In English "3:00 morning" could be mistaken for 3 AM,
// so screens that list or ask for times also say "Ethiopian time".
//
// The server has the same rule in Services/EthiopianClock.cs (for phone and
// Telegram messages); keep them in sync.

export type DayPart = "night" | "morning" | "day" | "evening";

export const DAY_PARTS: Record<"am" | "en", Record<DayPart, string>> = {
  am: { night: "ሌሊት", morning: "ጠዋት", day: "ቀን", evening: "ማታ" },
  en: { night: "night", morning: "morning", day: "daytime", evening: "evening" },
};

const lang = (locale: string) => (locale === "am" ? "am" : "en");
const twoDigits = (n: number) => String(n).padStart(2, "0");

/** Which part of the day an hour (0–23) is in: each is 6 hours long. */
export function dayPartOf(hour: number): DayPart {
  if (hour < 6) return "night";
  if (hour < 12) return "morning";
  return hour < 18 ? "day" : "evening";
}

/** The hour as said in Ethiopian time: 7 → 1, 12 → 6, 18 → 12, 20 → 2. */
export function ethiopianHour(hour: number): number {
  return (hour + 6) % 12 || 12;
}

/** A whole hour to choose from: "ጠዋት 3 ሰዓት" / "3 o'clock morning". */
export function formatHour(hour: number, locale: string): string {
  const part = DAY_PARTS[lang(locale)][dayPartOf(hour)];
  return lang(locale) === "am" ? `${part} ${ethiopianHour(hour)} ሰዓት` : `${ethiopianHour(hour)} o'clock ${part}`;
}

export interface ClockTime {
  hour: number; // 0–23
  minute: number;
}

/** "09:30" → { hour: 9, minute: 30 } */
export function parseClock(hhmm: string): ClockTime {
  const [hour, minute] = hhmm.split(":").map(Number);
  return { hour, minute };
}

/** The phone's local time of a moment. */
export const clockOf = (date: Date): ClockTime => ({ hour: date.getHours(), minute: date.getMinutes() });

/** 9:00 → "ጠዋት 3 ሰዓት" / "3:00 morning"; 9:30 → "ጠዋት 3:30 ሰዓት" / "3:30 morning". */
export function formatEthiopianTime({ hour, minute }: ClockTime, locale: string): string {
  const part = DAY_PARTS[lang(locale)][dayPartOf(hour)];
  const h = ethiopianHour(hour);
  if (lang(locale) === "en") return `${h}:${twoDigits(minute)} ${part}`;
  return `${part} ${minute === 0 ? h : `${h}:${twoDigits(minute)}`} ሰዓት`;
}

/**
 * From–to, saying the part of the day once when both ends share it:
 * "ጠዋት 3:00 – 3:30 ሰዓት" / "3:00 – 3:30 morning", otherwise
 * "ጠዋት 3 – ቀን 6 ሰዓት" / "3:00 morning – 6:00 daytime".
 */
export function formatEthiopianRange(start: ClockTime, end: ClockTime, locale: string): string {
  const parts = DAY_PARTS[lang(locale)];
  const [from, to] = [parts[dayPartOf(start.hour)], parts[dayPartOf(end.hour)]];
  // Minutes on both ends or on neither, so the two read alike
  const minutes = lang(locale) === "en" || start.minute !== 0 || end.minute !== 0;
  const say = (time: ClockTime) => `${ethiopianHour(time.hour)}${minutes ? `:${twoDigits(time.minute)}` : ""}`;
  if (lang(locale) === "en") {
    return from === to ? `${say(start)} – ${say(end)} ${to}` : `${say(start)} ${from} – ${say(end)} ${to}`;
  }
  return from === to ? `${from} ${say(start)} – ${say(end)} ሰዓት` : `${from} ${say(start)} – ${to} ${say(end)} ሰዓት`;
}
