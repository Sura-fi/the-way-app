"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { db, type BibleQueueRow, type CachedBibleProgress } from "@/lib/db";
import { ApiError, apiFetch } from "@/lib/api";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { PLAN_TOTAL_DAYS, PLAN_YEAR, planDayForDate } from "@/lib/biblePlan";
import { type BibleProgress, deriveProgress } from "@/lib/bibleProgress";
import { applyDailyPlanLocally, saveBibleProgress, syncPendingBibleReads } from "@/lib/sync";
import { todayYmd, toLocalYmd } from "@/lib/dates";

export type MarkOutcome = "ok" | "queued" | "rejected";

/**
 * The god child's Bible plan progress, working offline too.
 *
 * What's shown = the server's last answer (cached on the phone)
 *              + marks still waiting in the offline queue,
 * re-derived the same way the server derives it (lib/bibleProgress.ts).
 * Online, every tap goes to the server; if that fails, it joins the queue
 * and is sent later by syncPendingLogs().
 */
export function useBiblePlan() {
  const { isOnline } = useOnline();
  const today = todayYmd();

  const [base, setBase] = useState<CachedBibleProgress | null>(null);
  const [queue, setQueue] = useState<BibleQueueRow[]>([]);
  const [loading, setLoading] = useState(true);

  const reloadQueue = useCallback(async () => setQueue(await db.bibleQueue.toArray()), []);

  const accept = useCallback(async (progress: BibleProgress) => {
    await saveBibleProgress(progress);
    setBase({ ...progress, id: "me", savedOn: todayYmd() });
  }, []);

  // ── Load: cached copy first (instant, offline), then the server ──
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await db.bibleProgress.get("me");
      if (!cancelled && cached) setBase(cached);
      await reloadQueue();

      if (isOnline) {
        try {
          // Send offline marks first; the answer is then fully up to date
          const fresh =
            (await syncPendingBibleReads()) ?? (await apiFetch<BibleProgress>("/api/bible/progress"));
          if (!cancelled) await accept(fresh);
          await reloadQueue();
        } catch {
          // Offline after all: keep the cached copy
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOnline, accept, reloadQueue]);

  // ── What the screen shows ──
  const progress: BibleProgress = useMemo(() => {
    const todayPlanDay = planDayForDate(today);
    const yesterday = toLocalYmd(new Date(Date.now() - 86_400_000));
    // No copy yet (first use, offline): start counting from today
    const known: BibleProgress = base ?? {
      ethYear: PLAN_YEAR,
      totalDays: PLAN_TOTAL_DAYS,
      todayPlanDay,
      startDay: Math.max(1, todayPlanDay),
      readDays: [],
      missedDays: [],
      percent: 0,
      streak: 0,
      readToday: false,
    };
    // A copy saved on an earlier day: "today" has moved on since
    const stale = base && base.savedOn !== today;
    const fresh: BibleProgress = stale
      ? {
          ...known,
          todayPlanDay,
          readToday: false,
          // a streak that reached yesterday is still alive today
          streak: base.savedOn === yesterday && base.readToday ? known.streak : 0,
        }
      : { ...known, todayPlanDay };

    const readDays = new Set(fresh.readDays);
    const ordered = [...queue].sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
    for (const op of ordered) {
      if (op.read) readDays.add(op.planDay);
      else readDays.delete(op.planDay);
    }
    const markedToday = ordered.some((op) => op.read && op.localDate === today);
    return deriveProgress(fresh, readDays, markedToday);
  }, [base, queue, today]);

  // ── Mark / undo ──
  const setRead = useCallback(
    async (planDay: number, read: boolean): Promise<MarkOutcome> => {
      const op: BibleQueueRow = { planDay, read, localDate: todayYmd(), queuedAt: new Date().toISOString() };
      // Show it at once; it's replaced by the server's answer (or persisted) below
      setQueue((q) => [...q.filter((x) => x.planDay !== planDay), op]);

      if (isOnline) {
        try {
          const fresh = read
            ? await apiFetch<BibleProgress>("/api/bible/read", {
                method: "POST",
                body: JSON.stringify({ planDay, localDate: op.localDate }),
              })
            : await apiFetch<BibleProgress>(`/api/bible/read/${planDay}`, { method: "DELETE" });
          await accept(fresh);
          // Today's checklist mirrors it: tick on mark; on undo, untick only
          // if nothing else was marked today (the server's rule)
          if (read) await applyDailyPlanLocally(op.localDate, true, true);
          else if (!fresh.readToday) await applyDailyPlanLocally(op.localDate, false, true);
          await reloadQueue();
          return "ok";
        } catch (err) {
          if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
            await reloadQueue(); // e.g. a future day: drop the optimistic mark
            return "rejected";
          }
          // Network trouble: fall through and queue it
        }
      }

      await db.bibleQueue.put(op);
      if (read) await applyDailyPlanLocally(op.localDate, true, false);
      await reloadQueue();
      return "queued";
    },
    [isOnline, accept, reloadQueue]
  );

  return {
    progress,
    loading,
    pendingCount: queue.length,
    markRead: (planDay: number) => setRead(planDay, true),
    unmark: (planDay: number) => setRead(planDay, false),
  };
}
