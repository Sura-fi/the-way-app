"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { ETHIOPIAN_MONTHS, formatYmd, toEthiopian, type CalendarDate } from "@/lib/ethiopianCalendar";
import { todayYmd } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** What a day has: open times, bookings, or both (shown as dots). */
export type DayMark = { open?: boolean; booked?: boolean };

// Sunday first, like the rest of the app
const WEEKDAYS = {
  am: ["እ", "ሰ", "ማ", "ረ", "ሐ", "ዓ", "ቅ"],
  en: ["S", "M", "T", "W", "T", "F", "S"],
} as const;

/** "ታኅሣሥ – ጥር 2019" for the Ethiopian months a Gregorian month spans. */
function ethiopianSpan(first: CalendarDate, last: CalendarDate, locale: "am" | "en"): string {
  const a = toEthiopian(first);
  const b = toEthiopian(last);
  const name = (d: CalendarDate) => ETHIOPIAN_MONTHS[locale][d.month - 1];
  if (a.year !== b.year) return `${name(a)} ${a.year} – ${name(b)} ${b.year}`;
  if (a.month !== b.month) return `${name(a)} – ${name(b)} ${b.year}`;
  return `${name(a)} ${a.year}`;
}

/**
 * A month grid that shows both calendars: in Amharic the Ethiopian day is the
 * big number and the Gregorian one small; in English the other way round.
 * The grid itself follows Gregorian months (the phone's calendar), so the
 * header names both the Gregorian month and the Ethiopian months it covers.
 */
export function DualCalendar({
  month,
  onMonthChange,
  selected,
  onSelect,
  marks,
  isDisabled,
  minMonth,
}: {
  /** Any date in the month to show (local). */
  month: Date;
  onMonthChange: (first: Date) => void;
  selected: string | null;
  onSelect: (ymd: string) => void;
  marks?: Record<string, DayMark>;
  isDisabled?: (ymd: string) => boolean;
  /** Earliest month the back arrow can reach. */
  minMonth?: Date;
}) {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const year = month.getFullYear();
  const m = month.getMonth();
  const today = todayYmd();

  const weeks = useMemo(() => {
    const firstWeekday = new Date(year, m, 1).getDay();
    const days = new Date(year, m + 1, 0).getDate();
    const cells: (number | null)[] = [...Array(firstWeekday).fill(null)];
    for (let d = 1; d <= days; d++) cells.push(d);
    while (cells.length % 7) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  }, [year, m]);

  const gregorianLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(new Date(year, m, 1));
  const ethiopianLabel = ethiopianSpan(
    { year, month: m + 1, day: 1 },
    { year, month: m + 1, day: new Date(year, m + 1, 0).getDate() },
    lang
  );
  const [primary, secondary] = lang === "am" ? [ethiopianLabel, gregorianLabel] : [gregorianLabel, ethiopianLabel];

  const canGoBack = !minMonth || new Date(year, m, 1) > new Date(minMonth.getFullYear(), minMonth.getMonth(), 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10"
          disabled={!canGoBack}
          onClick={() => onMonthChange(new Date(year, m - 1, 1))}
          aria-label={t("appointments.prev_month")}
        >
          <ChevronLeft className="!size-5" />
        </Button>
        <div className="min-w-0 text-center leading-tight" aria-live="polite">
          <p className={cn("truncate font-bold", lang === "am" && "font-ethiopic")}>{primary}</p>
          <p className={cn("truncate text-xs text-muted-foreground", lang === "en" && "font-ethiopic")}>{secondary}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10"
          onClick={() => onMonthChange(new Date(year, m + 1, 1))}
          aria-label={t("appointments.next_month")}
        >
          <ChevronRight className="!size-5" />
        </Button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted-foreground" aria-hidden>
        {WEEKDAYS[lang].map((d, i) => (
          <span key={i} className={cn("py-1", lang === "am" && "font-ethiopic")}>
            {d}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" role="grid">
        {weeks.flat().map((day, i) => {
          if (day === null) return <span key={i} />;
          const ymd = formatYmd({ year, month: m + 1, day });
          const eth = toEthiopian({ year, month: m + 1, day });
          const [big, small] = lang === "am" ? [eth.day, day] : [day, eth.day];
          const mark = marks?.[ymd];
          const disabled = isDisabled?.(ymd) ?? false;
          const isSelected = selected === ymd;
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-selected={isSelected}
              aria-current={ymd === today ? "date" : undefined}
              disabled={disabled}
              onClick={() => onSelect(ymd)}
              className={cn(
                "relative flex h-12 flex-col items-center justify-center rounded-lg text-sm transition-colors",
                "hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "disabled:pointer-events-none disabled:opacity-35",
                ymd === today && !isSelected && "ring-1 ring-primary",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary"
              )}
            >
              <span className="font-semibold leading-none tabular-nums">{big}</span>
              <span className={cn("mt-0.5 text-[10px] leading-none tabular-nums", isSelected ? "opacity-80" : "text-muted-foreground")}>
                {small}
              </span>
              {(mark?.open || mark?.booked) && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {mark.booked && <span className={cn("h-1 w-1 rounded-full", isSelected ? "bg-primary-foreground" : "bg-primary")} />}
                  {mark.open && <span className={cn("h-1 w-1 rounded-full", isSelected ? "bg-primary-foreground/70" : "bg-success")} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
