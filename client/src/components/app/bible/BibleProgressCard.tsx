"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Flame, Undo2 } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { BibleMonthGrid } from "@/components/app/bible/BibleMonthGrid";
import { ProgressRing } from "@/components/app/bible/ProgressRing";
import { ReadingLines } from "@/components/app/bible/ReadingLines";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { type PlanDay, ethiopianDateOfPlanDay, getPlanDay, gregorianDateOfPlanDay } from "@/lib/biblePlan";
import type { BibleProgress } from "@/lib/bibleProgress";
import { formatEthiopian } from "@/lib/ethiopianCalendar";
import { cn } from "@/lib/utils";

/**
 * The priest's view of one god child's Bible plan (read-only): what the child
 * should read today and whether they have, their progress, and a month grid.
 * Tapping a day in the grid shows that day's reading instead of today's.
 */
export function BibleProgressCard({ userId }: { userId: string }) {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am" && "font-ethiopic";
  const [progress, setProgress] = useState<BibleProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [month, setMonth] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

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

  // "Today" is the god child's today: the server works it out in their time zone
  const today = progress.todayPlanDay;
  const todayDay = getPlanDay(today);
  const shown = (selectedDay ? getPlanDay(selectedDay) : null) ?? todayDay;
  const shownMonth = month ?? todayDay?.m ?? 1;

  const gregDate = (day: PlanDay) =>
    gregorianDateOfPlanDay(day).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });

  // Read · not read yet (today) · missed · still to come · before they started (no badge)
  const status = (day: number) => {
    if (readSet.has(day))
      return (
        <Badge variant="success" className="gap-1">
          <Check className="h-3 w-3" />
          {t("bible.read_done")}
        </Badge>
      );
    if (day === today) return <Badge variant="outline">{t("bible.not_read_yet")}</Badge>;
    if (missedSet.has(day)) return <Badge variant="destructive">{t("bible.legend_missed")}</Badge>;
    if (day > today) return <Badge variant="secondary">{t("bible.upcoming")}</Badge>;
    return null;
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className={cn("flex items-center gap-2 text-lg", ethiopic)}>
          <BookOpen className="h-5 w-5 text-primary" />
          {t("bible.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* ── The reading: today's, or the day tapped in the grid ── */}
        {!shown ? (
          <p className={cn("rounded-lg bg-secondary/50 p-4 text-center text-sm text-muted-foreground", ethiopic)}>
            {today < 1
              ? t("bible.not_started").replace("{date}", formatEthiopian(ethiopianDateOfPlanDay(getPlanDay(1)!), lang, true))
              : t("bible.finished")}
          </p>
        ) : (
          <div
            data-testid="priest-bible-reading"
            className={cn(
              "space-y-3 rounded-lg border p-4",
              readSet.has(shown.d) ? "border-success/40 bg-success/5" : "bg-secondary/40"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className={cn("min-w-0", ethiopic)}>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {shown.d === today
                    ? t("bible.today_reading")
                    : t("bible.day_of").replace("{day}", String(shown.d)).replace("{total}", String(progress.totalDays))}
                </p>
                <p className="font-semibold text-primary">{formatEthiopian(ethiopianDateOfPlanDay(shown), lang, true)}</p>
                <p className="text-xs text-muted-foreground">{gregDate(shown)}</p>
              </div>
              <div className="shrink-0">{status(shown.d)}</div>
            </div>
            <ReadingLines day={shown} locale={lang} className="text-base" />
            <div className="flex items-center justify-between gap-2">
              <span className={cn("text-xs text-muted-foreground", ethiopic)}>
                {t("bible.chapters").replace("{count}", String(shown.ch))}
              </span>
              {shown.d !== today && todayDay && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-muted-foreground"
                  onClick={() => {
                    setSelectedDay(null);
                    setMonth(null);
                  }}
                >
                  <Undo2 />
                  {t("bible.back_to_today")}
                </Button>
              )}
            </div>
          </div>
        )}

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

        <div className="mx-auto max-w-sm space-y-2">
          <BibleMonthGrid
            month={shownMonth}
            onMonthChange={setMonth}
            readDays={readSet}
            missedDays={missedSet}
            todayPlanDay={today}
            selectedDay={selectedDay}
            onSelect={(d) => setSelectedDay((current) => (current === d || d === today ? null : d))}
            futureSelectable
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
          <p className={cn("text-center text-xs text-muted-foreground", ethiopic)}>{t("bible.priest_day_hint")}</p>
        </div>
      </CardContent>
    </Card>
  );
}
