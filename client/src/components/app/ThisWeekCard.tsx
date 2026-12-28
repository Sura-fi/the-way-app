"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, ChevronRight } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { WeekProgress } from "@/components/app/WeekProgress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import type { ActivitySelections } from "@/lib/activities";
import type { WeekHistoryItem, WeekLogsResponse } from "@/lib/types";

// The server decides which week is current (week math lives there), so ask it
// for the list, then load that week.
async function loadCurrentWeek(): Promise<WeekLogsResponse> {
  const weeks = await apiFetch<WeekHistoryItem[]>("/api/me/weeks");
  const current = weeks.find((w) => w.isCurrentWeek);
  if (!current) throw new Error("No current week");
  return apiFetch<WeekLogsResponse>(`/api/me/weeks/${current.weekNumber}`);
}

/**
 * "This week" graph + summary on Today's "all completed" screen.
 * Needs the server, so it hides itself offline (the month calendar below still works).
 */
export function ThisWeekCard({ todayLog }: { todayLog: ActivitySelections & { logDate: string } }) {
  const { t } = useLocale();
  const { isOnline } = useOnline();
  const [week, setWeek] = useState<WeekLogsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  // Load when online; try again when the connection comes back
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    setFailed(false);
    loadCurrentWeek()
      .then((w) => !cancelled && setWeek(w))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  if (failed || (!week && !isOnline)) return null;
  if (!week) return <Skeleton className="h-96 rounded-xl" />;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 font-ethiopic text-base">
          <BarChart3 className="h-5 w-5 text-primary" />
          {t("today.this_week_title").replace("{week}", String(week.weekNumber))}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <WeekProgress week={week} todayLog={todayLog} />
        <Button asChild variant="ghost" size="sm" className="ml-auto flex w-fit text-muted-foreground">
          <Link href={`/me/history?week=${week.weekNumber}`}>
            {t("today.see_all_weeks")}
            <ChevronRight />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
