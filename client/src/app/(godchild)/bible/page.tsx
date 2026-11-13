"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BookOpenText, Check, ChevronRight, CloudOff, Flame, Info, Undo2 } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { BibleMonthGrid, type MonthGridLabels } from "@/components/app/bible/BibleMonthGrid";
import { ProgressRing } from "@/components/app/bible/ProgressRing";
import { ReadingLines } from "@/components/app/bible/ReadingLines";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type MarkOutcome, useBiblePlan } from "@/hooks/useBiblePlan";
import {
  PLAN_TOTAL_DAYS,
  type PlanDay,
  ethiopianDateOfPlanDay,
  getPlanDay,
  gregorianDateOfPlanDay,
} from "@/lib/biblePlan";
import { formatEthiopian } from "@/lib/ethiopianCalendar";
import { cn } from "@/lib/utils";

export default function BiblePage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const { progress, loading, pendingCount, markRead, unmark } = useBiblePlan();
  const [busyDay, setBusyDay] = useState<number | null>(null);

  const todayDay = getPlanDay(progress.todayPlanDay);
  const readSet = useMemo(() => new Set(progress.readDays), [progress.readDays]);
  const missedSet = useMemo(() => new Set(progress.missedDays), [progress.missedDays]);

  // Month tab: starts on this month; tapping a day opens it below the grid
  const [month, setMonth] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const shownMonth = month ?? todayDay?.m ?? 1;

  const ethDate = (day: PlanDay, withYear = true) => formatEthiopian(ethiopianDateOfPlanDay(day), lang, withYear);
  const gregDate = (day: PlanDay) =>
    gregorianDateOfPlanDay(day).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  const act = async (planDay: number, read: boolean) => {
    setBusyDay(planDay);
    const outcome: MarkOutcome = read ? await markRead(planDay) : await unmark(planDay);
    if (outcome === "queued") toast(t("bible.marked_offline"));
    if (outcome === "rejected") toast.error(t("bible.future"));
    setBusyDay(null);
  };

  const gridLabels: MonthGridLabels = {
    read: t("bible.legend_read"),
    missed: t("bible.legend_missed"),
    today: t("bible.legend_today"),
    prevMonth: t("bible.prev_month"),
    nextMonth: t("bible.next_month"),
  };

  if (loading && progress.readDays.length === 0) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }

  const startDay = getPlanDay(progress.startDay);
  const selected = selectedDay ? getPlanDay(selectedDay) : null;

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-ethiopic text-2xl font-bold leading-tight">{t("bible.title")}</h1>
        <Button asChild variant="ghost" size="sm" className="shrink-0 text-muted-foreground">
          <Link href="/bible/about">
            <Info />
            {t("bible.about")}
          </Link>
        </Button>
      </div>

      {/* ── Today's reading ─────────────────────── */}
      {progress.todayPlanDay < 1 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t("bible.not_started").replace("{date}", ethDate(getPlanDay(1)!))}
          </CardContent>
        </Card>
      ) : !todayDay ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">{t("bible.finished")}</CardContent>
        </Card>
      ) : (
        <Card className={cn("overflow-hidden", readSet.has(todayDay.d) && "border-success/40")}>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={cn("text-xl font-bold leading-tight text-primary", lang === "am" && "font-ethiopic")}>
                  {ethDate(todayDay)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{gregDate(todayDay)}</p>
              </div>
              <Badge variant="secondary" className="shrink-0 tabular-nums">
                {t("bible.day_of").replace("{day}", String(todayDay.d)).replace("{total}", String(PLAN_TOTAL_DAYS))}
              </Badge>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {t("bible.today_reading")} · {t("bible.chapters").replace("{count}", String(todayDay.ch))}
              </p>
              <ReadingLines day={todayDay} locale={lang} className="text-lg" />
            </div>

            {readSet.has(todayDay.d) ? (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-success/10 px-4 py-2.5">
                <span className="flex items-center gap-2 font-medium text-success">
                  <Check className="h-5 w-5" />
                  {t("bible.read_done")}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyDay === todayDay.d}
                  onClick={() => act(todayDay.d, false)}
                >
                  <Undo2 />
                  {t("bible.undo")}
                </Button>
              </div>
            ) : (
              <Button
                variant="success"
                size="touch"
                className="w-full bg-success text-success-foreground hover:bg-success/90"
                disabled={busyDay === todayDay.d}
                onClick={() => act(todayDay.d, true)}
              >
                <BookOpenText />
                {t("bible.mark_read")}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Progress at a glance ────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="flex flex-col items-center justify-center gap-1 p-3">
          <ProgressRing percent={progress.percent} size={56} label={`${t("bible.progress")} ${progress.percent}%`} />
          <span className="text-xs text-muted-foreground">{t("bible.progress")}</span>
        </Card>
        <Card className="flex flex-col items-center justify-center gap-1 p-3">
          <Flame className={cn("h-6 w-6", progress.streak > 0 ? "text-primary" : "text-muted-foreground/40")} />
          <span className="text-lg font-bold tabular-nums">
            {t("bible.streak_days").replace("{count}", String(progress.streak))}
          </span>
          <span className="text-xs text-muted-foreground">{t("bible.streak")}</span>
        </Card>
        <Card className="flex flex-col items-center justify-center gap-1 p-3">
          <span
            className={cn(
              "text-2xl font-bold tabular-nums",
              progress.missedDays.length > 0 ? "text-destructive" : "text-success"
            )}
          >
            {progress.missedDays.length}
          </span>
          <span className="text-xs text-muted-foreground">{t("bible.missed")}</span>
        </Card>
      </div>

      {pendingCount > 0 && (
        <p className="flex items-center gap-2 rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
          <CloudOff className="h-4 w-4 shrink-0" />
          {t("bible.pending_sync").replace("{count}", String(pendingCount))}
        </p>
      )}

      {/* ── Catch-up · Month ───────────────────── */}
      <Tabs defaultValue={progress.missedDays.length > 0 ? "catchup" : "month"}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="catchup" className={cn(lang === "am" && "font-ethiopic")}>
            {t("bible.tab_catchup")} ({progress.missedDays.length})
          </TabsTrigger>
          <TabsTrigger value="month" className={cn(lang === "am" && "font-ethiopic")}>
            {t("bible.tab_month")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catchup" className="space-y-3">
          {progress.missedDays.length === 0 ? (
            <Card className="shadow-none">
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                {t("bible.caught_up")}
              </CardContent>
            </Card>
          ) : (
            <>
              {startDay && (
                <p className="text-xs text-muted-foreground">
                  {t("bible.catchup_hint").replace("{date}", ethDate(startDay, false))}
                </p>
              )}
              {progress.missedDays.map((planDay) => {
                const day = getPlanDay(planDay);
                if (!day) return null;
                return (
                  <Card key={planDay}>
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={cn("text-xs font-medium text-destructive", lang === "am" && "font-ethiopic")}>
                          {ethDate(day, false)}
                        </p>
                        <ReadingLines day={day} locale={lang} className="text-sm" />
                      </div>
                      <Button
                        variant="success"
                        size="sm"
                        className="shrink-0 rounded-full"
                        disabled={busyDay === planDay}
                        onClick={() => act(planDay, true)}
                        aria-label={`${t("bible.mark_read")}: ${ethDate(day, false)}`}
                      >
                        <Check />
                        {t("bible.read_short")}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </>
          )}
        </TabsContent>

        <TabsContent value="month" className="space-y-3">
          <Card>
            <CardContent className="p-4">
              <BibleMonthGrid
                month={shownMonth}
                onMonthChange={(m) => {
                  setMonth(m);
                  setSelectedDay(null);
                }}
                readDays={readSet}
                missedDays={missedSet}
                todayPlanDay={progress.todayPlanDay}
                selectedDay={selectedDay}
                onSelect={(d) => setSelectedDay((cur) => (cur === d ? null : d))}
                locale={lang}
                labels={gridLabels}
              />
            </CardContent>
          </Card>

          {selected && (
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className={cn("font-bold", lang === "am" && "font-ethiopic")}>{ethDate(selected)}</p>
                    <p className="text-xs text-muted-foreground">{gregDate(selected)}</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {t("bible.chapters").replace("{count}", String(selected.ch))}
                  </Badge>
                </div>
                <ReadingLines day={selected} locale={lang} />
                {readSet.has(selected.d) ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-success">
                      <Check className="h-4 w-4" />
                      {t("bible.read_done")}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyDay === selected.d}
                      onClick={() => act(selected.d, false)}
                    >
                      <Undo2 />
                      {t("bible.undo")}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="success"
                    size="sm"
                    className="rounded-full"
                    disabled={busyDay === selected.d}
                    onClick={() => act(selected.d, true)}
                  >
                    <Check />
                    {t("bible.mark_read")}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Link
        href="/bible/about"
        className="flex items-center justify-between rounded-xl border bg-card p-4 text-sm font-medium transition-colors hover:bg-secondary/40"
      >
        <span className={cn(lang === "am" && "font-ethiopic")}>{t("bible.about_link")}</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
    </div>
  );
}
