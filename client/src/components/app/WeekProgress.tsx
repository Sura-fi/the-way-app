"use client";

import { Target } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import ProgressGraph from "@/components/app/ProgressGraph";
import { ACTIVITIES, type ActivitySelections } from "@/lib/activities";
import type { WeekLogsResponse } from "@/lib/types";

type DayLog = ActivitySelections & { logDate: string };

// The server fills days without a log with an empty id
const EMPTY_ID = "00000000-0000-0000-0000-000000000000";

/**
 * One week's bar graph plus the "Strongest / Needs Focus" summary.
 *
 * Display only: the caller fetches the week (GET /api/me/weeks/{n}).
 * Shared by Weekly history and by Today's "all completed" screen, so the
 * summary rules live in one place.
 *
 * `todayLog` (optional) replaces the server's row for that date, so today's bar
 * matches what the god child just ticked even if the last save is still on its way.
 */
export function WeekProgress({ week, todayLog }: { week: WeekLogsResponse; todayLog?: DayLog }) {
  const { t } = useLocale();

  // The 7 dates of the week (UTC math, so no time-zone drift)
  const dateRange: string[] = [];
  const day = new Date(week.weekStart);
  for (let i = 0; i < 7; i++) {
    dateRange.push(day.toISOString().split("T")[0]);
    day.setUTCDate(day.getUTCDate() + 1);
  }

  let logs: DayLog[] = week.logs.filter(
    (log): log is NonNullable<typeof log> => !!log && log.id !== EMPTY_ID
  );
  if (todayLog && dateRange.includes(todayLog.logDate)) {
    logs = [...logs.filter((l) => l.logDate !== todayLog.logDate), todayLog];
  }

  // Strongest / Needs Focus are computed here (not taken from the server's
  // summary) so an activity that was never done still shows as "Needs Focus".
  const counts = ACTIVITIES.map((activity) => ({
    label: t(activity.labelKey),
    count: logs.filter((l) => (l[activity.key]?.length ?? 0) > 0).length,
  }));
  const maxCount = Math.max(0, ...counts.map((c) => c.count));
  const strongest = counts.filter((c) => c.count === maxCount && c.count > 0).map((c) => c.label);
  const needsFocus = counts.filter((c) => c.count < maxCount).map((c) => c.label);

  return (
    <>
      <div className="w-full h-64 mb-6">
        <ProgressGraph logs={logs} dateRange={dateRange} />
      </div>

      {(week.isComplete || week.isCurrentWeek) && (
        <div className="bg-white/50 p-4 rounded-xl border border-parchment-dark/10 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-gold-muted" />
            <h4 className="font-bold text-sm text-umber-deep">{t("history.summary")}</h4>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="text-umber-soft font-medium">{t("history.strongest")}</span>
              <span className="text-sage">{strongest.join(", ") || "—"}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-umber-soft font-medium">{t("history.needs_focus")}</span>
              <span className="text-warm-red/80">{needsFocus.join(", ") || "—"}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
