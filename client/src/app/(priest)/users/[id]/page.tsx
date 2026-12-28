"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale } from "@/components/providers/LocaleProvider";
import { apiFetch } from "@/lib/api";
import { Avatar } from "@/components/app/Avatar"; 
import {
  ArrowLeft,
  Flame,
  BarChart3,
  Table2,
  ClipboardList,
  UserX,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Target,
  Mail,
  Phone
} from "lucide-react";
import { toast } from "sonner";
import ReviewSection from "@/components/app/ReviewSection";
import { BibleProgressCard } from "@/components/app/bible/BibleProgressCard";
import { useConfirm } from "@/components/app/ConfirmDialog";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { PresenceIndicator, PresenceChange } from "@/components/app/PresenceIndicator";
import ProgressGraph from "@/components/app/ProgressGraph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { parseLocalDate, toLocalYmd, todayYmd } from "@/lib/dates";
import type { DailyLog, WeekLogsResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

// Keep this synchronized with backend UserDetailResponse
interface UserDetail {
  id: string;
  formalName: string;
  spiritualName: string;
  email: string;
  phoneNumber: string;
  profilePictureUrl?: string | null;
  isActive: boolean;
  totalLogs: number;
  completionRate: number;
  currentStreak: number;
  joinedAt: string;
  currentWeekNumber: number;
  currentDayInWeek: number;
  currentWeekStart: string;
  currentWeekEnd: string;
  isOnline: boolean;
  lastSeenAt: string | null;
}

// The checklist stores choice keys ("Morning", "Psalms"…); show them in
// Father's language, using the same labels the god child ticked.
const CHOICE_SECTIONS = ["prayer_choices", "bible_choices", "spiritual_choices", "deeds_choices", "evil_choices"];
function getChoiceLabel(key: string, t: (path: string) => string): string {
  for (const section of CHOICE_SECTIONS) {
    const path = `today.${section}.${key}`;
    const label = t(path);
    if (label !== path) return label; // t() returns the path itself when a key is missing
  }
  return key;
}

function formatSelections(items: string[] | undefined, t: (path: string) => string): string {
  if (!items || items.length === 0) return "—";
  return items.map((it) => {
    if (it.startsWith("Other:")) return it.slice(6) || getChoiceLabel("Other", t);
    return getChoiceLabel(it, t);
  }).join(", ");
}

export default function PriestUserDetailPage() {
  const { t, locale } = useLocale();
  const dateLocale = locale === "am" ? "am-ET" : "en-US";
  const router = useRouter();
  const params = useParams();
  const userId = params.id as string;

  const [user, setUser] = useState<UserDetail | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [weekData, setWeekData] = useState<WeekLogsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingWeek, setIsLoadingWeek] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "graph">("table");
  const { confirm, confirmDialog } = useConfirm();

  // ── Fetch user details ───────────
  useEffect(() => {
    async function fetchUser() {
      setIsLoading(true);
      try {
        const userData = await apiFetch<UserDetail>(`/api/users/${userId}`);
        setUser(userData);
        setSelectedWeek(userData.currentWeekNumber);
      } catch {
        // Handle error silently
      }
      setIsLoading(false);
    }
    if (userId) fetchUser();
  }, [userId]);

  // ── Fetch specific week ───────────
  useEffect(() => {
    async function fetchWeek() {
      if (!selectedWeek || !userId) return;
      setIsLoadingWeek(true);
      try {
        const data = await apiFetch<WeekLogsResponse>(`/api/users/${userId}/logs/week/${selectedWeek}`);
        setWeekData(data);
      } catch {
        setWeekData(null);
      }
      setIsLoadingWeek(false);
    }
    fetchWeek();
  }, [userId, selectedWeek]);

  // ── Live online / last-seen updates ──────────
  useHubEvent<PresenceChange>("PresenceChanged", (p) => {
    setUser((u) =>
      u && u.id === p.userId ? { ...u, isOnline: p.isOnline, lastSeenAt: p.lastSeenAt } : u
    );
  });

  // ── Toggle user active status ─────────────────
  const handleToggleStatus = async () => {
    if (!user) return;
    const confirmMsg = user.isActive ? t("priest.confirm_deactivate") : t("priest.confirm_activate");
    const ok = await confirm({
      title: confirmMsg,
      confirmLabel: user.isActive ? t("priest.deactivate") : t("priest.activate"),
      destructive: user.isActive,
    });
    if (!ok) return;

    setIsTogglingStatus(true);
    try {
      await apiFetch(`/api/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      // Functional update: a presence change may have arrived while the dialog was open
      setUser((u) => (u ? { ...u, isActive: !user.isActive } : u));
    } catch {
      // Handle error silently
    }
    setIsTogglingStatus(false);
  };

  // ── Hard Delete user ──────────────────────────
  const handleDelete = async () => {
    if (!user) return;
    const ok = await confirm({
      title: t("priest.delete_godchild"),
      description: t("priest.confirm_delete"),
      destructive: true,
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      await apiFetch(`/api/users/${userId}`, { method: "DELETE" });
      router.replace("/children");
    } catch {
      // Handle error silently
    }
    setIsDeleting(false);
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl space-y-4">
        <Skeleton className="h-8 w-48 rounded" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <Card className="shadow-none">
        <CardContent className="p-8 text-center text-muted-foreground">
          {t("priest.user_not_found")}
        </CardContent>
      </Card>
    );
  }

  // Calculate dates for the table (always 7 days based on week bounds)
  const dateRange: string[] = [];
  const validLogs: DailyLog[] = [];
  const logsByDate = new Map<string, DailyLog>();

  if (weekData) {
    // Week logs are always 7 items, null if not exist/future
    const currentD = parseLocalDate(weekData.weekStart);
    for (let i = 0; i < 7; i++) {
      dateRange.push(toLocalYmd(currentD));
      currentD.setDate(currentD.getDate() + 1);
    }

    weekData.logs.forEach(log => {
      if (log && log.id !== "00000000-0000-0000-0000-000000000000") {
        logsByDate.set(log.logDate, log);
        validLogs.push(log);
      }
    });
  }

  // Map server category keys to translated display names
  const categoryLabel = (key: string): string => {
    const map: Record<string, string> = {
      Prayer: t("today.prayer"),
      BibleReading: t("today.bible_reading"),
      SpiritualBooks: t("today.spiritual_books"),
      GoodDeeds: t("today.good_deeds"),
      AvoidingEvil: t("today.avoiding_evil"),
    };
    return map[key] ?? key;
  };

  // One stat tile's hover tooltip (same look for all three)
  const tooltipClasses =
    "absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-48 p-3 rounded-xl bg-foreground/95 backdrop-blur-md text-card text-xs font-medium opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-xl z-20 text-center leading-relaxed";
  const tooltipArrowClasses =
    "absolute top-full left-1/2 -translate-x-1/2 border-[5px] border-transparent border-t-foreground/95";

  return (
    <div className="max-w-4xl space-y-6">
      {/* ── Header & Stats Card ─────────────────── */}
      <Card className="relative overflow-hidden">
        <CardContent className="flex flex-col pt-6 pb-6 px-4 sm:px-8">
          {/* Subtle background decoration */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />

          {/* Top bar: back + status */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/children")}
                className="h-11 w-11 -ml-2 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                aria-label={t("priest.back_to_children")}
                title={t("priest.back_to_children")}
              >
                <ArrowLeft className="!size-5" />
              </Button>
              <span
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide border",
                  user.isActive
                    ? "bg-success/10 text-success border-success/20"
                    : "bg-destructive/10 text-destructive border-destructive/20"
                )}
              >
                <span className={cn("w-1.5 h-1.5 rounded-full", user.isActive ? "bg-success animate-pulse" : "bg-destructive")} />
                {user.isActive ? t("priest.active") : t("priest.inactive")}
              </span>
            </div>

            {/* Centered identity */}
            <div className="flex flex-col items-center text-center">
              <Avatar src={user.profilePictureUrl} name={user.spiritualName} sizeClasses="w-20 h-20" textClasses="text-3xl" zoomable />
              <h1 className="text-2xl sm:text-3xl font-bold font-ethiopic mt-3">
                {user.formalName}
              </h1>
              <p className="text-lg font-ethiopic text-muted-foreground/80 italic">
                {user.spiritualName}
              </p>
              <PresenceIndicator isOnline={user.isOnline} lastSeenAt={user.lastSeenAt} className="mt-1" />

              <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-sm text-foreground/70 mt-3">
                <div className="flex items-center gap-1.5 min-w-0 break-all">
                  <Mail className="w-4 h-4 shrink-0 text-muted-foreground/60" />
                  {user.email}
                </div>
                {user.phoneNumber && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 shrink-0 text-muted-foreground/60" />
                    {user.phoneNumber}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-center items-center gap-3 mt-3">
                <Badge variant="secondary" className="rounded-md font-medium text-muted-foreground">
                  {t("priest.joined")} {new Date(user.joinedAt).toLocaleDateString(dateLocale, { month: "short", day: "numeric", year: "numeric" })}
                </Badge>
                <Badge variant="outline" className="rounded-md border-primary/20 bg-primary/10 font-bold text-primary">
                  {t("priest.week_day")
                    .replace("{week}", String(user.currentWeekNumber))
                    .replace("{day}", String(user.currentDayInWeek))}
                </Badge>
              </div>
            </div>
          </div>

          {/* Divider */}
          <Separator className="my-6 relative" />

          {/* Global Stats — 3-up card grid */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 relative">

            {/* Lifetime Logs */}
            <div className="group relative bg-card/50 rounded-xl border border-border/40 p-3 sm:p-4 flex flex-col items-center text-center cursor-help">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center mb-2 transition-all duration-300 group-hover:bg-primary/20 group-hover:scale-105">
                <ClipboardList className="w-5 h-5 text-primary" />
              </div>
              <span className="text-2xl font-bold text-primary leading-none">
                {user.totalLogs}
              </span>
              <span className="text-xs font-medium mt-1">
                {t("priest.lifetime_logs")}
              </span>
              {/* Tooltip */}
              <div className={tooltipClasses}>
                {t("priest.lifetime_logs_hint")}
                <div className={tooltipArrowClasses}></div>
              </div>
            </div>

            {/* Current Pace */}
            <div className="group relative bg-card/50 rounded-xl border border-border/40 p-3 sm:p-4 flex flex-col items-center text-center cursor-help">
              <div className="relative w-14 h-14 flex items-center justify-center mb-1 transition-transform duration-300 group-hover:scale-105">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-primary/20"
                    strokeWidth="4"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-primary transition-all duration-1000 ease-out"
                    strokeWidth="4"
                    strokeDasharray={`${user.completionRate}, 100`}
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-xs font-bold text-primary">
                  {user.completionRate}%
                </span>
              </div>
              <span className="text-xs font-medium mt-1">
                {t("priest.current_pace")}
              </span>
              {/* Tooltip */}
              <div className={tooltipClasses}>
                {t("priest.current_pace_hint")}
                <div className={tooltipArrowClasses}></div>
              </div>
            </div>

            {/* Current Streak */}
            <div className="group relative bg-card/50 rounded-xl border border-border/40 p-3 sm:p-4 flex flex-col items-center text-center cursor-help">
              <div className="w-11 h-11 rounded-xl bg-destructive/10 flex items-center justify-center mb-2 transition-all duration-300 group-hover:bg-destructive/20 group-hover:scale-105">
                <Flame className="w-5 h-5 text-destructive" />
              </div>
              <span className="text-2xl font-bold text-destructive leading-none">
                {user.currentStreak}
              </span>
              <span className="text-xs font-medium mt-1">
                {t("priest.current_streak")}
              </span>
              {/* Tooltip */}
              <div className={tooltipClasses}>
                {t("priest.current_streak_hint")}
                <div className={tooltipArrowClasses}></div>
              </div>
            </div>
          </div>

          {/* Divider */}
          <Separator className="my-6 relative" />

          {/* Admin actions — footer, de-emphasized */}
          <div className="flex flex-wrap items-center justify-center gap-2 relative">
            <Button
              variant="ghost"
              size="touch"
              onClick={handleToggleStatus}
              disabled={isTogglingStatus}
              className={cn(
                "px-3 text-xs",
                user.isActive
                  ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                  : "text-success hover:bg-success/10 hover:text-success"
              )}
            >
              <UserX className="!size-3.5" />
              {user.isActive ? t("priest.deactivate") : t("priest.activate")}
            </Button>
            <span className="text-border">•</span>
            <Button
              variant="ghost"
              size="touch"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="!size-3.5" />
              {isDeleting ? t("priest.deleting") : t("priest.delete_godchild")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Weekly View Section ──────────────────── */}
      <Card className="overflow-hidden">
        {/* Week Navigator */}
        <div className="bg-accent/10 p-4 border-b border-border/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSelectedWeek(prev => prev ? Math.max(1, prev - 1) : 1)}
              disabled={selectedWeek === 1}
              className="h-11 w-11 shrink-0 text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-30"
              aria-label={t("priest.prev_week")}
              title={t("priest.prev_week")}
            >
              <ChevronLeft className="!size-5" />
            </Button>
            <div className="flex flex-col items-center min-w-0 sm:min-w-32">
              <span className="font-bold">
                {selectedWeek === user.currentWeekNumber
                  ? t("priest.current_week").replace("{week}", String(selectedWeek))
                  : t("father.week").replace("{week}", String(selectedWeek))}
              </span>
              {weekData && (
                <span className="text-xs text-muted-foreground">
                  {parseLocalDate(weekData.weekStart).toLocaleDateString(dateLocale, { month: "short", day: "numeric" })} - {parseLocalDate(weekData.weekEnd).toLocaleDateString(dateLocale, { month: "short", day: "numeric" })}
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSelectedWeek(prev => prev ? Math.min(user.currentWeekNumber, prev + 1) : user.currentWeekNumber)}
              disabled={selectedWeek === user.currentWeekNumber}
              className="h-11 w-11 shrink-0 text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-30"
              aria-label={t("priest.next_week")}
              title={t("priest.next_week")}
            >
              <ChevronRight className="!size-5" />
            </Button>
          </div>

          {/* Table / Graph switch: tabs that only change viewMode */}
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "table" | "graph")}>
            <TabsList className="h-11">
              <TabsTrigger value="table" className="h-full gap-1.5 px-3 text-xs font-bold">
                <Table2 className="w-3.5 h-3.5" />
                {t("priest.view_table")}
              </TabsTrigger>
              <TabsTrigger value="graph" className="h-full gap-1.5 px-3 text-xs font-bold">
                <BarChart3 className="w-3.5 h-3.5" />
                {t("priest.view_graph")}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {isLoadingWeek ? (
          <div className="p-8 flex justify-center">
            <div className="flex space-x-4">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-48 rounded" />
                <Skeleton className="h-4 w-32 rounded" />
              </div>
            </div>
          </div>
        ) : weekData ? (
          <>
            {viewMode === "table" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-accent/5">
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 whitespace-nowrap">{t("priest.day")}</th>
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 text-center">{t("today.prayer")}</th>
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 text-center">{t("today.bible_reading")}</th>
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 text-center">{t("today.spiritual_books")}</th>
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 text-center">{t("today.good_deeds")}</th>
                      <th className="px-2 sm:px-5 py-2 sm:py-3 text-[11px] sm:text-sm font-medium border-b border-border/20 text-center">{t("today.avoiding_evil")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/10">
                    {dateRange.map((date, i) => {
                      const log = logsByDate.get(date);
                      const d = parseLocalDate(date);
                      
                      const todayStr = todayYmd();
                      
                      const isToday = date === todayStr;
                      const isFuture = date > todayStr;

                      return (
                        <tr key={date} className={cn("transition-colors", isToday ? "bg-success/5" : "hover:bg-accent/5")}>
                          <td className="px-2 sm:px-5 py-3 sm:py-4 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className={cn("font-medium", isToday && "text-success font-bold")}>
                                {t("priest.day_n").replace("{day}", String(i + 1))}
                              </span>
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                {d.toLocaleDateString(dateLocale, { weekday: "short", month: "short", day: "numeric" })}
                              </span>
                            </div>
                          </td>

                          {[
                            log?.prayer,
                            log?.bibleReading,
                            log?.spiritualBooks,
                            log?.goodDeeds,
                            log?.avoidingEvil,
                          ].map((items, idx) => {
                            const hasItems = items && items.length > 0;
                            return (
                              <td key={idx} className="px-2 sm:px-3 py-3 sm:py-4 text-center max-w-[60px] sm:max-w-40">
                                {isFuture ? (
                                  <span className="inline-block w-2 h-2 rounded-full bg-accent/20" />
                                ) : hasItems ? (
                                  <span
                                    title={formatSelections(items, t)}
                                    className="text-[10px] sm:text-xs leading-snug block whitespace-normal break-words"
                                  >
                                    {formatSelections(items, t)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-accent/10 text-muted-foreground/40 font-bold text-xs">
                                    —
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {viewMode === "graph" && (
              <div className="p-5">
                <ProgressGraph logs={validLogs} dateRange={dateRange} />
              </div>
            )}

            {/* 7th Day Summary (Visible if week is complete or it's day 7) */}
            {(weekData.isComplete || (weekData.isCurrentWeek && user.currentDayInWeek === 7)) && (
              <div className="border-t border-border/20 bg-secondary/30 p-6 relative">
                {!weekData.isCurrentWeek && (
                  <div className="relative sm:absolute sm:top-4 sm:right-4 mb-2 sm:mb-0">
                    <Button
                      variant="ghost"
                      size="touch"
                      onClick={async () => {
                        const ok = await confirm({
                          title: t("priest.clear_week_confirm").replace("{week}", String(selectedWeek)),
                          confirmLabel: t("priest.clear"),
                          destructive: true,
                        });
                        if (!ok) return;
                        try {
                          await apiFetch(`/api/users/${userId}/weeks/${selectedWeek}`, { method: "DELETE" });
                          window.location.reload();
                        } catch {
                          toast.error(t("priest.clear_week_failed"));
                        }
                      }}
                      className="-ml-3 sm:ml-0 px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="!size-3.5" />
                      {t("priest.clear_week")}
                    </Button>
                  </div>
                )}
                
                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <Target className="w-5 h-5 text-primary" />
                  <h3 className="font-bold">{t("priest.week_summary").replace("{week}", String(selectedWeek))}</h3>
                  {weekData.hasReview ? (
                    <Badge variant="success" className="rounded-full border-success/20 px-2 text-[10px] font-bold">
                      ✓ {t("priest.reviewed")}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="rounded-full border-destructive/20 bg-destructive/10 px-2 text-[10px] font-bold text-destructive">
                      {t("priest.needs_review")}
                    </Badge>
                  )}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="bg-card/50 p-4 rounded-xl border border-border/40">
                    <div className="text-sm text-muted-foreground mb-1">{t("priest.active_days")}</div>
                    <div className="text-2xl font-bold">{weekData.summary.daysWithActivity} <span className="text-sm font-normal text-muted-foreground">/ 7</span></div>
                  </div>
                  <div className="bg-card/50 p-4 rounded-xl border border-border/40">
                    <div className="text-sm text-muted-foreground mb-1">{t("priest.completion_rate")}</div>
                    <div className="text-2xl font-bold text-primary">{weekData.summary.completionRate}%</div>
                  </div>

                  {/* Qualitative — Walking Strong */}
                  {weekData.summary.strongestAreas.length > 0 && (
                    <div className="bg-card/50 p-4 rounded-xl border border-border/40 sm:col-span-2">
                      <div className="text-sm text-muted-foreground mb-1">{t("priest.walking_strong")}</div>
                      <p className="text-sm text-success italic leading-relaxed">
                        {weekData.summary.strongestAreas.length === 5
                          ? t("priest.summary_excellent").replace("{name}", user.spiritualName)
                          : t("priest.summary_good")
                              .replace("{name}", user.spiritualName)
                              .replace("{activity}", weekData.summary.strongestAreas
                                .map(categoryLabel).join(` ${t("common.and")} `))}
                      </p>
                    </div>
                  )}

                  {/* Qualitative — Gentle Encouragement */}
                  {weekData.summary.weakestAreas.length > 0 && (
                    <div className="bg-card/50 p-4 rounded-xl border border-border/40 sm:col-span-2">
                      <div className="text-sm text-muted-foreground mb-1">{t("priest.encouragement")}</div>
                      <p className="text-sm text-destructive/80 italic leading-relaxed">
                        {t("priest.summary_low")
                            .replace("{name}", user.spiritualName)
                            .replace("{activity}", weekData.summary.weakestAreas
                              .map(categoryLabel).join(` ${t("common.and")} `))}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="p-8 text-center text-muted-foreground">{t("common.load_failed")}</div>
        )}
      </Card>

      {/* Yearly Bible plan */}
      <BibleProgressCard userId={userId} />

      {/* Priest Reviews */}
      <ReviewSection userId={userId} />

      {confirmDialog}
    </div>
  );
}
