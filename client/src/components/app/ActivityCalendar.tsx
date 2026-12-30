"use client";

import { useState, useEffect, useMemo, memo } from "react";
import { ChevronLeft, ChevronRight, CloudOff } from "lucide-react";
import { db } from "@/lib/db";
import { apiFetch } from "@/lib/api";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { countCompletedActivities, type ActivitySelections } from "@/lib/activities";
import { todayYmd } from "@/lib/dates";
import { ETHIOPIAN_MONTHS, toEthiopian, type CalendarDate } from "@/lib/ethiopianCalendar";
import { cn } from "@/lib/utils";

interface ActivityCalendarProps {
  refreshKey: number;
  /** Days before this one ("YYYY-MM-DD") stay unmarked: the Me page counts only the last 90. */
  since?: string;
}

// Minimal shape the calendar needs — satisfied by BOTH the server response
// (ChecklistResponse) and a local Dexie LocalDailyLog, so neither path errors.
type CalendarLog = ActivitySelections & { logDate: string };

// Sunday first, like DualCalendar
const DAY_NAMES = {
  am: ["እ", "ሰ", "ማ", "ረ", "ሐ", "ዓ", "ቅ"],
  en: ["S", "M", "T", "W", "T", "F", "S"],
} as const;

/** "ታኅሣሥ – ጥር 2019" for the Ethiopian months a Gregorian month spans (as in DualCalendar). */
function ethiopianSpan(first: CalendarDate, last: CalendarDate, lang: "am" | "en"): string {
  const a = toEthiopian(first);
  const b = toEthiopian(last);
  const name = (d: CalendarDate) => ETHIOPIAN_MONTHS[lang][d.month - 1];
  if (a.year !== b.year) return `${name(a)} ${a.year} – ${name(b)} ${b.year}`;
  if (a.month !== b.month) return `${name(a)} – ${name(b)} ${b.year}`;
  return `${name(a)} ${a.year}`;
}

function getMonthDays(year: number, month: number): (number | null)[][] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = [];

  for (let i = 0; i < firstDay; i++) week.push(null);

  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }

  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return weeks;
}

function ActivityCalendar({ refreshKey, since }: ActivityCalendarProps) {
  const { isOnline } = useOnline();
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";

  const today = useMemo(() => todayYmd(), []);

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [logs, setLogs] = useState<CalendarLog[]>([]);
  const [loading, setLoading] = useState(true);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthEnd = `${year}-${String(month + 1).padStart(2, "0")}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, "0")}`;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    async function loadMonth() {
      try {
        // Server is the source of truth — survives the offline-cache clear.
        const result = await apiFetch<CalendarLog[]>(
          `/api/me/logs?from=${monthStart}&to=${monthEnd}`
        );
        if (!cancelled) setLogs(result);
      } catch {
        // Offline / server unreachable — fall back to local Dexie.
        const local = await db.dailyLogs
          .where("logDate")
          .between(monthStart, monthEnd, true, true)
          .toArray();
        if (!cancelled) setLogs(local);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMonth();

    return () => {
      cancelled = true;
    };
    // isOnline added so reconnecting re-fetches the current month from the server.
  }, [monthStart, monthEnd, refreshKey, isOnline]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, CalendarLog>();
    for (const log of logs) {
      if (since && log.logDate < since) continue;
      map.set(log.logDate, log);
    }
    return map;
  }, [logs, since]);

  const weeks = useMemo(() => getMonthDays(year, month), [year, month]);

  // Both calendars in the header, like DualCalendar: in Amharic the Ethiopian
  // months come first, in English the Gregorian month. The grid stays Gregorian.
  const gregorianLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(currentDate);
  const ethiopianLabel = ethiopianSpan(
    { year, month: month + 1, day: 1 },
    { year, month: month + 1, day: new Date(year, month + 1, 0).getDate() },
    lang
  );
  const [monthLabel, otherMonthLabel] =
    lang === "am" ? [ethiopianLabel, gregorianLabel] : [gregorianLabel, ethiopianLabel];

  const goPrev = () =>
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const goNext = () =>
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  return (
    <Card className="relative overflow-hidden border-l-4 border-l-primary">
      <CardContent className="p-5">
        {/* Decorative top bar */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary/10 via-primary to-primary/10" />

        {/* Header with cross */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={goPrev}
            className="h-11 w-11 shrink-0 text-primary hover:bg-primary/10 hover:text-primary"
            aria-label={t("appointments.prev_month")}
          >
            <ChevronLeft className="!size-5" />
          </Button>

          <div className="flex min-w-0 items-center gap-2">
            <span className="text-primary text-lg">✝</span>
            <div className="min-w-0 text-center leading-tight" aria-live="polite">
              <p className="truncate text-sm font-bold font-ethiopic tracking-wide">
                {monthLabel}
              </p>
              <p className="truncate text-[11px] font-ethiopic text-muted-foreground">
                {otherMonthLabel}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={goNext}
            className="h-11 w-11 shrink-0 text-primary hover:bg-primary/10 hover:text-primary"
            aria-label={t("appointments.next_month")}
          >
            <ChevronRight className="!size-5" />
          </Button>
        </div>

        {/* Day-of-week header */}
        <div className="grid grid-cols-7 mb-1.5">
          {/* index key: "S" and "T" each appear twice */}
          {DAY_NAMES[lang].map((name, i) => (
            <div
              key={i}
              className={cn(
                "text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-widest py-1",
                lang === "am" && "font-ethiopic"
              )}
            >
              {name}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="space-y-0.5">
          {loading
            ? Array.from({ length: 5 }).map((_, wi) => (
                <div key={wi} className="grid grid-cols-7 gap-0.5">
                  {Array.from({ length: 7 }).map((_, di) => (
                    <Skeleton key={di} className="h-11" />
                  ))}
                </div>
              ))
            : weeks.map((week, wi) => (
                <div
                  key={wi}
                  className={cn(
                    "grid grid-cols-7 gap-0.5 rounded-md px-0.5 py-0.5",
                    wi % 2 === 1 && "bg-secondary/40"
                  )}
                >
                  {week.map((day, di) => {
                    if (day === null)
                      return <div key={di} className="h-11" />;

                    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                    const log = logsByDate.get(dateStr);
                    const completed = countCompletedActivities(log);
                    const isToday = dateStr === today;
                    // Like DualCalendar: the Ethiopian day is the big number in
                    // Amharic, the Gregorian one in English
                    const ethDay = toEthiopian({ year, month: month + 1, day }).day;
                    const [bigDay, smallDay] = lang === "am" ? [ethDay, day] : [day, ethDay];

                    let bg = "";
                    let textColor = "text-muted-foreground";
                    let dotColor = "";

                    if (completed === 5) {
                      bg = "bg-success/20";
                      textColor = "text-success font-bold";
                      dotColor = "bg-success";
                    } else if (completed > 0) {
                      bg = "bg-primary/15";
                      textColor = "text-foreground font-semibold";
                      dotColor = "bg-primary";
                    }

                    return (
                      <div
                        key={di}
                        className={cn(
                          "h-11 rounded-lg flex flex-col items-center justify-center text-xs transition-all relative",
                          bg,
                          textColor,
                          isToday
                            ? "ring-1 ring-primary shadow-[0_0_6px_hsl(var(--primary)_/_0.25)]"
                            : "hover:ring-1 hover:ring-border/20"
                        )}
                      >
                        <span className="font-ethiopic leading-none tabular-nums">{bigDay}</span>
                        <span className="mt-0.5 text-[10px] font-normal leading-none tabular-nums text-muted-foreground">
                          {smallDay}
                        </span>
                        {completed > 0 && (
                          <span
                            className={cn("absolute bottom-0.5 w-1 h-1 rounded-full", dotColor)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
        </div>

        {/* Decorative divider */}
        <div className="flex items-center justify-center gap-2 my-3 text-[10px] text-primary/30">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
          <span>✝</span>
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
        </div>

        {/* Legend */}
        <div
          className={cn(
            "flex items-center justify-center gap-5 text-[11px] text-muted-foreground",
            lang === "am" && "font-ethiopic"
          )}
        >
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-success/50" />
            {t("today.legend_all")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-primary/50" />
            {t("today.legend_partial")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent/30" />
            {t("today.legend_none")}
          </span>
        </div>

        {/* Offline notice — calendar falls back to local data when offline */}
        {!isOnline && (
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <CloudOff className="w-3 h-3" />
            <span>{t("today.offline_data")}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default memo(ActivityCalendar);
