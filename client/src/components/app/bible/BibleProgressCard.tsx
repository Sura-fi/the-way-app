"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Flame } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { BibleMonthGrid } from "@/components/app/bible/BibleMonthGrid";
import { ProgressRing } from "@/components/app/bible/ProgressRing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { getPlanDay } from "@/lib/biblePlan";
import type { BibleProgress } from "@/lib/bibleProgress";
import { cn } from "@/lib/utils";

/** The priest's view of one god child's Bible plan (read-only). */
export function BibleProgressCard({ userId }: { userId: string }) {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const [progress, setProgress] = useState<BibleProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [month, setMonth] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<BibleProgress>(`/api/users/${userId}/bible-progress`)
      .then((p) => !cancelled && setProgress(p))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const readSet = useMemo(() => new Set(progress?.readDays ?? []), [progress]);
  const missedSet = useMemo(() => new Set(progress?.missedDays ?? []), [progress]);

  if (failed) return null;
  if (!progress) return <Skeleton className="h-72 rounded-xl" />;

  const shownMonth = month ?? getPlanDay(progress.todayPlanDay)?.m ?? 1;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className={cn("flex items-center gap-2 text-lg", lang === "am" && "font-ethiopic")}>
          <BookOpen className="h-5 w-5 text-primary" />
          {t("bible.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center justify-around gap-4">
          <div className="flex flex-col items-center gap-1">
            <ProgressRing percent={progress.percent} size={64} label={`${t("bible.progress")} ${progress.percent}%`} />
            <span className="text-xs text-muted-foreground">{t("bible.progress")}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="flex items-center gap-1 text-2xl font-bold tabular-nums">
              <Flame className={cn("h-5 w-5", progress.streak > 0 ? "text-primary" : "text-muted-foreground/40")} />
              {progress.streak}
            </span>
            <span className="text-xs text-muted-foreground">{t("bible.streak")}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span
              className={cn(
                "text-2xl font-bold tabular-nums",
                progress.missedDays.length > 0 ? "text-destructive" : "text-success"
              )}
            >
              {progress.missedDays.length}
            </span>
            <span className="text-xs text-muted-foreground">{t("bible.missed")}</span>
          </div>
        </div>

        <div className="mx-auto max-w-sm">
          <BibleMonthGrid
            month={shownMonth}
            onMonthChange={setMonth}
            readDays={readSet}
            missedDays={missedSet}
            todayPlanDay={progress.todayPlanDay}
            locale={lang}
            compact
            labels={{
              read: t("bible.legend_read"),
              missed: t("bible.legend_missed"),
              today: t("bible.legend_today"),
              prevMonth: t("bible.prev_month"),
              nextMonth: t("bible.next_month"),
            }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
