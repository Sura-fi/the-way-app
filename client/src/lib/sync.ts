import { db, type LocalDailyLog } from "@/lib/db";
import { apiFetch } from "@/lib/api";
import { DAILY_PLAN_SELECTION, type BibleProgress } from "@/lib/bibleProgress";
import { todayYmd } from "@/lib/dates";

// ── One upload at a time ────────────────────────
// Every upload goes through this queue, so two uploads can never overtake each
// other. Without it, an older copy of a day could reach the server after a newer
// one and silently win. Each job also reads the LATEST row from Dexie when it
// runs, so whatever is queued always sends the newest data.
let queue: Promise<unknown> = Promise.resolve();

function runExclusive<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job);
  queue = result.catch(() => undefined); // a failed job must not block the next
  return result;
}

/**
 * Mark a row "synced" only if it still holds the version we sent. If the user
 * edited again while the request was in flight, the row stays "pending" and
 * the newer edit is sent on the next run, so no update is lost.
 */
async function markSyncedIfUnchanged(id: number, sentVersion: string) {
  await db.dailyLogs
    .where("id")
    .equals(id)
    .and((row) => row.updatedAt === sentVersion)
    .modify({ syncStatus: "synced" });
}

/**
 * Upload one day's latest local state, if it has unsent changes.
 * Throws if the request fails (the row then stays "pending").
 */
export function pushDay(logDate: string): Promise<void> {
  return runExclusive(async () => {
    const row = await db.dailyLogs.where("logDate").equals(logDate).first();
    if (!row?.id || row.syncStatus !== "pending") return; // nothing new to send

    await apiFetch("/api/checklist/today", {
      method: "PUT",
      body: JSON.stringify({
        logDate: row.logDate,
        prayer: row.prayer,
        bibleReading: row.bibleReading,
        spiritualBooks: row.spiritualBooks,
        goodDeeds: row.goodDeeds,
        avoidingEvil: row.avoidingEvil,
      }),
    });
    await markSyncedIfUnchanged(row.id, row.updatedAt);
  });
}

/**
 * Syncs all pending local logs to the server in one batch.
 * Called on app load, when the network comes back, after login and before logout.
 * Never throws: on failure the rows stay "pending" and are retried next time.
 */
export async function syncPendingLogs(): Promise<void> {
  await syncPendingDailyLogs();
  // Bible marks after the logs: a mark ticks "Today's plan reading" on the
  // server, so it must not be overwritten by an older copy of the same day.
  await syncPendingBibleReads();
}

function syncPendingDailyLogs(): Promise<void> {
  return runExclusive(async () => {
    const pendingLogs = await db.dailyLogs
      .where("syncStatus")
      .equals("pending")
      .toArray();

    if (pendingLogs.length === 0) return;

    const entries = pendingLogs.map((log) => ({
      logDate: log.logDate,
      prayer: log.prayer,
      bibleReading: log.bibleReading,
      spiritualBooks: log.spiritualBooks,
      goodDeeds: log.goodDeeds,
      avoidingEvil: log.avoidingEvil,
    }));

    await apiFetch("/api/checklist/sync", {
      method: "POST",
      body: JSON.stringify(entries),
    });

    for (const log of pendingLogs) {
      if (log.id !== undefined) await markSyncedIfUnchanged(log.id, log.updatedAt);
    }
  }).catch(() => {
    // Server unreachable — rows stay "pending" and will retry next time
  });
}

// ── Yearly Bible plan ───────────────────────────

/** Keep the server's latest progress on the phone, for offline viewing. */
export async function saveBibleProgress(progress: BibleProgress): Promise<void> {
  await db.bibleProgress.put({ ...progress, id: "me", savedOn: todayYmd() });
}

/**
 * Uploads Bible marks made offline, oldest first, and stores the progress the
 * server answers with. Never throws: on failure the marks stay queued.
 * Returns the fresh progress, or null if there was nothing to send / it failed.
 */
export function syncPendingBibleReads(): Promise<BibleProgress | null> {
  return runExclusive(async () => {
    const queued = (await db.bibleQueue.toArray()).sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
    if (queued.length === 0) return null;

    const progress = await apiFetch<BibleProgress>("/api/bible/read/sync", {
      method: "POST",
      body: JSON.stringify(queued.map(({ planDay, read, localDate }) => ({ planDay, read, localDate }))),
    });

    // Remove only what was sent; a newer tap on the same day stays queued
    await db.transaction("rw", db.bibleQueue, async () => {
      for (const sent of queued) {
        const row = await db.bibleQueue.get(sent.planDay);
        if (row?.queuedAt === sent.queuedAt) await db.bibleQueue.delete(sent.planDay);
      }
    });
    await saveBibleProgress(progress);
    return progress;
  }).catch(() => null);
}

/**
 * Mirrors a Bible mark on the phone's copy of that day's checklist
 * (Bible Reading ▸ "Today's plan reading"), so Today shows it straight away.
 *
 * - Online, the server has already made the same change: the local row is
 *   only updated to match (a synced row stays synced). If there is no local
 *   row, nothing is created; Today loads the day from the server.
 * - Offline, the row is marked pending so the tick is uploaded with the day.
 */
export async function applyDailyPlanLocally(localDate: string, add: boolean, online: boolean): Promise<void> {
  await db.transaction("rw", db.dailyLogs, async () => {
    const row = await db.dailyLogs.where("logDate").equals(localDate).first();
    const now = new Date().toISOString();
    if (!row) {
      if (!add || online) return;
      await db.dailyLogs.add({
        logDate: localDate,
        prayer: [],
        bibleReading: [DAILY_PLAN_SELECTION],
        spiritualBooks: [],
        goodDeeds: [],
        avoidingEvil: [],
        syncStatus: "pending",
        updatedAt: now,
      } as LocalDailyLog);
      return;
    }
    if (row.bibleReading.includes(DAILY_PLAN_SELECTION) === add || row.id === undefined) return;
    await db.dailyLogs.update(row.id, {
      bibleReading: add
        ? [...row.bibleReading, DAILY_PLAN_SELECTION]
        : row.bibleReading.filter((s) => s !== DAILY_PLAN_SELECTION),
      updatedAt: now,
      syncStatus: online && row.syncStatus === "synced" ? "synced" : "pending",
    });
  });
}
