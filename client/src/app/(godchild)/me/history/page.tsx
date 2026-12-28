"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { apiFetch } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, Trash2, CalendarDays, CheckCircle2, MessageSquare } from "lucide-react";
import { useConfirm } from "@/components/app/ConfirmDialog";
import { WeekProgress } from "@/components/app/WeekProgress";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { WeekHistoryItem, WeekLogsResponse } from "@/lib/types";

function WeekDetail({
  weekNumber,
  onClear,
}: {
  weekNumber: number;
  onClear: () => void;
}) {
  const { t } = useLocale();
  const [data, setData] = useState<WeekLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchWeek() {
      try {
        const result = await apiFetch<WeekLogsResponse>(`/api/me/weeks/${weekNumber}`);
        setData(result);
      } catch {
        // Silent fail
      }
      setLoading(false);
    }
    fetchWeek();
  }, [weekNumber]);

  if (loading) return <div className="p-4 flex justify-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!data) return <div className="p-4 text-center text-muted-foreground text-sm">{t("common.load_failed")}</div>;

  return (
    <div className="border-t border-border/10 p-4 space-y-5 bg-secondary/20">
      <WeekProgress week={data} />

      {data.hasReview && (
        <div className="bg-success/10 p-3 rounded-lg border border-success/20 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-success" />
          <span className="text-sm font-medium text-success">{t("history.priest_reviewed") || "Priest Reviewed ✓"}</span>
        </div>
      )}

      {/* Father's comments now live on the Father tab; link there instead */}
      {(data.reviews?.length ?? 0) > 0 && (
        <Link
          href="/father"
          className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border/20 bg-card/60 p-3 text-sm font-medium transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            {t("father.see_comments")} ({data.reviews.length})
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      {!data.isCurrentWeek && (
        <div className="flex justify-end pt-2">
          <Button
            variant="ghost"
            size="touch"
            onClick={onClear}
            className="px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="!size-3.5" />
            {t("history.clear_week")}
          </Button>
        </div>
      )}
    </div>
  );
}

function HistorySkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
    </div>
  );
}

// useSearchParams needs a Suspense boundary for the production build (Next 14)
export default function HistoryPage() {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <HistoryContent />
    </Suspense>
  );
}

function HistoryContent() {
  const searchParams = useSearchParams();
  // ?week=N opens that week (old /history?week=N links redirect here)
  const focusWeek = Number(searchParams.get("week")) || null;

  const [weeks, setWeeks] = useState<WeekHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedWeek, setExpandedWeek] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { t, locale } = useLocale();
  const { confirm, confirmDialog } = useConfirm();

  const loadWeeks = useCallback(async () => {
    try {
      const data = await apiFetch<WeekHistoryItem[]>("/api/me/weeks");
      // Show newest first
      setWeeks(data.sort((a, b) => b.weekNumber - a.weekNumber));
    } catch {
      // Silent fail
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadWeeks();
  }, [loadWeeks]);

  // Open the linked week (also when already on this page)
  useEffect(() => {
    if (focusWeek) setExpandedWeek(focusWeek);
  }, [focusWeek]);

  const handleClearWeek = async (weekNumber: number) => {
    const ok = await confirm({
      title: t("history.clear_week_title").replace("{week}", String(weekNumber)),
      description: t("history.clear_week_desc"),
      confirmLabel: t("history.clear_week"),
      destructive: true,
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      await apiFetch(`/api/me/weeks/${weekNumber}`, { method: "DELETE" });
      // Reload instead of removing the week: Father's comments are kept,
      // so the week can still have something to show.
      setExpandedWeek(null);
      await loadWeeks();
    } catch {
      toast.error(t("history.clear_week_failed"));
    }
    setIsDeleting(false);
  };

  if (loading) {
    return <HistorySkeleton />;
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center gap-2 mb-6">
        <Button asChild variant="ghost" size="icon" className="-ml-2 h-11 w-11 text-muted-foreground">
          <Link href="/me" aria-label={t("nav.tab_me")}>
            <ArrowLeft className="!size-5" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold font-ethiopic">
          {t("me.history_title")}
        </h1>
      </div>

      {weeks.length === 0 ? (
        <Card>
          <CardContent className="px-5 py-10 text-center text-muted-foreground">
            <CalendarDays className="w-10 h-10 mx-auto text-accent/50 mb-3" />
            <p>{t("history.empty")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {weeks.map(week => {
            const isExpanded = expandedWeek === week.weekNumber;
            const formatD = (dStr: string) =>
              new Date(dStr).toLocaleDateString(locale === "am" ? "am-ET" : "en-US", { month: "short", day: "numeric" });

            return (
              <Card key={week.weekNumber} className="overflow-hidden">
                <button
                  onClick={() => setExpandedWeek(isExpanded ? null : week.weekNumber)}
                  disabled={isDeleting}
                  aria-expanded={isExpanded}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-accent/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold font-ethiopic">
                        {week.isCurrentWeek
                          ? t("history.current_week")
                          : t("father.week").replace("{week}", String(week.weekNumber))}
                      </span>
                      {week.reviewCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-success" title={t("priest.reviewed")} />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatD(week.weekStart)} – {formatD(week.weekEnd)}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="block text-sm font-bold text-primary">{week.completionRate}%</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t("history.days_of_week").replace("{count}", String(week.daysWithActivity))}
                      </span>
                    </div>
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
                  </div>
                </button>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <WeekDetail
                        weekNumber={week.weekNumber}
                        onClear={() => handleClearWeek(week.weekNumber)}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
      )}

      {confirmDialog}
    </div>
  );
}
