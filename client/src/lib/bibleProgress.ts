// ── Bible plan progress: types and pure helpers ──
// Kept apart from biblePlan.ts on purpose: this file has no plan data, so the
// sync code (loaded on every page) can use it without pulling the whole
// 366-day plan into every page's bundle.

/** The checklist option ticked under Bible Reading when a plan reading is marked (same key as the server). */
export const DAILY_PLAN_SELECTION = "DailyPlan";

// ── Progress (mirrors BibleProgressResponse on the server) ──
export interface BibleProgress {
  ethYear: number;
  totalDays: number;
  todayPlanDay: number;
  startDay: number;
  readDays: number[];
  missedDays: number[];
  percent: number;
  streak: number;
  readToday: boolean;
}

/**
 * Re-derives the progress from a set of read days, the same way the server
 * does. Used offline, when marks are waiting to sync: the screen still shows
 * the right missed days and percent.
 */
export function deriveProgress(base: BibleProgress, readDays: Set<number>, markedToday: boolean): BibleProgress {
  const sorted = Array.from(readDays).sort((a, b) => a - b);
  const lastPastDay = Math.min(base.todayPlanDay - 1, base.totalDays);
  const missedDays: number[] = [];
  for (let day = Math.max(base.startDay, 1); day <= lastPastDay; day++) {
    if (!readDays.has(day)) missedDays.push(day);
  }
  const countable = base.totalDays - base.startDay + 1;
  const readCountable = sorted.filter((d) => d >= base.startDay).length;
  const percent =
    countable <= 0 || readCountable <= 0
      ? 0
      : Math.min(100, Math.max(1, Math.round((100 * readCountable) / countable)));
  // A first mark today extends the streak by one, like the server would
  const streak = markedToday && !base.readToday ? base.streak + 1 : base.streak;
  return { ...base, readDays: sorted, missedDays, percent, streak, readToday: base.readToday || markedToday };
}
