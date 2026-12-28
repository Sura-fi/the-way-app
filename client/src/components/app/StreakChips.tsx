"use client";

import { useEffect, useState } from "react";
import { BookOpen, Flame } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { useBiblePlan } from "@/hooks/useBiblePlan";
import { apiFetch } from "@/lib/api";
import { todayYmd } from "@/lib/dates";
import { cn } from "@/lib/utils";

const CACHE_KEY = "theway_streak_before_today";

/**
 * Two small streaks at the top of Today: days in a row with at least one
 * activity, and days in a row of the Bible plan.
 *
 * The activity streak is "the streak up to yesterday" (from the server, cached
 * for offline) plus 1 once anything is ticked today, so it updates the moment
 * the first activity is ticked, with no extra request.
 */
export function StreakChips({ tickedToday }: { tickedToday: boolean }) {
  const { t } = useLocale();
  const { isOnline } = useOnline();
  const { progress } = useBiblePlan();
  const [beforeToday, setBeforeToday] = useState<number | null>(null);

  useEffect(() => {
    const today = todayYmd();
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { date: string; value: number } | null;
      if (cached?.date === today) setBeforeToday(cached.value);
    } catch {
      // A broken cache entry: ignore it
    }
    if (!isOnline) return;
    let cancelled = false;
    apiFetch<{ streakBeforeToday: number }>(`/api/me/stats?date=${today}`)
      .then((s) => {
        // An older API without this field: keep whatever we had
        if (cancelled || typeof s.streakBeforeToday !== "number") return;
        setBeforeToday(s.streakBeforeToday);
        localStorage.setItem(CACHE_KEY, JSON.stringify({ date: today, value: s.streakBeforeToday }));
      })
      .catch(() => {
        // Offline after all: keep the cached number, or hide the chip
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const activityStreak = beforeToday === null ? null : beforeToday + (tickedToday ? 1 : 0);

  return (
    <div className="flex flex-wrap gap-2">
      {activityStreak !== null && (
        <Chip
          icon={<Flame className="h-4 w-4" />}
          active={activityStreak > 0}
          label={t("today.streak_activity").replace("{count}", String(activityStreak))}
        />
      )}
      <Chip
        icon={<BookOpen className="h-4 w-4" />}
        active={progress.streak > 0}
        label={t("today.streak_bible").replace("{count}", String(progress.streak))}
      />
    </div>
  );
}

function Chip({ icon, label, active }: { icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums",
        active ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground"
      )}
    >
      {icon}
      {label}
    </span>
  );
}
