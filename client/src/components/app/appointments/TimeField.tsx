"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { selectClass } from "@/components/app/appointments/ModePicker";
import { Label } from "@/components/ui/label";
import { DAY_PARTS, type DayPart, dayPartOf, formatHour, parseClock } from "@/lib/ethiopianClock";
import { cn } from "@/lib/utils";

const PARTS: DayPart[] = ["night", "morning", "day", "evening"]; // midnight to midnight, as the date runs
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const twoDigits = (n: number) => String(n).padStart(2, "0");

/**
 * A time of day in Ethiopian time: the hour ("ጠዋት 3 ሰዓት"), then the minutes.
 * The browser's own time field can only show AM/PM or 24 hours. The value
 * stays "HH:mm" on the 24-hour clock, which is what the server takes.
 */
export function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t, locale } = useLocale();
  const { hour, minute } = parseClock(value);
  const names = DAY_PARTS[locale === "am" ? "am" : "en"];
  const change = (h: number, m: number) => onChange(`${twoDigits(h)}:${twoDigits(m)}`);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <select
          id={id}
          value={hour}
          onChange={(e) => change(Number(e.target.value), minute)}
          className={cn(selectClass, "min-w-0 flex-1 pr-1")}
        >
          {PARTS.map((part) => (
            <optgroup key={part} label={names[part]}>
              {HOURS.filter((h) => dayPartOf(h) === part).map((h) => (
                <option key={h} value={h}>
                  {formatHour(h, locale)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          id={`${id}-minutes`}
          aria-label={`${label}: ${t("appointments.minutes_label")}`}
          value={minute}
          onChange={(e) => change(hour, Number(e.target.value))}
          className={cn(selectClass, "w-24 shrink-0 pr-1")}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {t("appointments.minutes").replace("{count}", twoDigits(m))}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** English only: "3:00 morning" could be read as 3 AM. The Amharic can't be misread. */
export function EthiopianTimeNote({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  if (locale === "am") return null;
  return <p className={cn("text-xs text-muted-foreground", className)}>{t("appointments.time_note")}</p>;
}
