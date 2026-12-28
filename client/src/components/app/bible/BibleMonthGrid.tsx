"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_MONTHS, PLAN_YEAR, planDaysOfMonth } from "@/lib/biblePlan";
import { ETHIOPIAN_MONTHS } from "@/lib/ethiopianCalendar";
import { cn } from "@/lib/utils";

type DayState = "read" | "missed" | "today" | "future" | "plain";

export interface MonthGridLabels {
  read: string;
  missed: string;
  today: string;
  prevMonth: string;
  nextMonth: string;
}

/**
 * One Ethiopian month of the plan: 30 days (Pagume 5–6) in rows of 6.
 * Shared by the god child's Bible tab (tap a day to open it and mark it) and
 * the priest's view of a god child (tap any day, future ones too, to see what
 * that day's reading is).
 */
export function BibleMonthGrid({
  month,
  onMonthChange,
  readDays,
  missedDays,
  todayPlanDay,
  selectedDay,
  onSelect,
  futureSelectable = false,
  locale,
  labels,
  compact = false,
}: {
  month: number;
  onMonthChange: (month: number) => void;
  readDays: Set<number>;
  missedDays: Set<number>;
  todayPlanDay: number;
  selectedDay?: number | null;
  onSelect?: (planDay: number) => void;
  /** Days still to come can be tapped too (only to look; nothing is marked). */
  futureSelectable?: boolean;
  locale: "am" | "en";
  labels: MonthGridLabels;
  compact?: boolean;
}) {
  const days = planDaysOfMonth(month);
  const monthIndex = PLAN_MONTHS.indexOf(month);

  const stateOf = (planDay: number): DayState => {
    if (readDays.has(planDay)) return "read";
    if (planDay === todayPlanDay) return "today";
    if (missedDays.has(planDay)) return "missed";
    if (planDay > todayPlanDay) return "future";
    return "plain"; // before they started
  };

  const stateLabel: Record<DayState, string> = {
    read: labels.read,
    missed: labels.missed,
    today: labels.today,
    future: "",
    plain: "",
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label={labels.prevMonth}
          disabled={monthIndex <= 0}
          onClick={() => onMonthChange(PLAN_MONTHS[monthIndex - 1])}
        >
          <ChevronLeft />
        </Button>
        <p className={cn("font-bold", locale === "am" && "font-ethiopic")}>
          {ETHIOPIAN_MONTHS[locale][month - 1]} {PLAN_YEAR}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={labels.nextMonth}
          disabled={monthIndex >= PLAN_MONTHS.length - 1}
          onClick={() => onMonthChange(PLAN_MONTHS[monthIndex + 1])}
        >
          <ChevronRight />
        </Button>
      </div>

      <div className={cn("grid grid-cols-6", compact ? "gap-1" : "gap-1.5")}>
        {days.map((day) => {
          const state = stateOf(day.d);
          const selectable = !!onSelect && (state !== "future" || futureSelectable);
          const name = `${ETHIOPIAN_MONTHS[locale][month - 1]} ${day.md}`;
          return (
            <button
              key={day.d}
              type="button"
              disabled={!selectable}
              onClick={() => onSelect?.(day.d)}
              aria-label={stateLabel[state] ? `${name}: ${stateLabel[state]}` : name}
              aria-pressed={onSelect ? selectedDay === day.d : undefined}
              className={cn(
                "flex items-center justify-center rounded-md border text-sm tabular-nums transition-colors",
                compact ? "h-8" : "h-11",
                state === "read" && "border-success bg-success text-success-foreground",
                state === "missed" && "border-destructive/30 bg-destructive/10 text-destructive",
                state === "today" && "border-primary bg-card font-bold ring-2 ring-primary",
                state === "future" && "border-transparent text-muted-foreground/50",
                state === "plain" && "border-transparent bg-muted/50 text-muted-foreground",
                selectable && "hover:brightness-95",
                selectedDay === day.d && "ring-2 ring-foreground ring-offset-1"
              )}
            >
              {day.md}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-success" />
          {labels.read}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-destructive/30 bg-destructive/10" />
          {labels.missed}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm ring-2 ring-primary" />
          {labels.today}
        </span>
      </div>
    </div>
  );
}
