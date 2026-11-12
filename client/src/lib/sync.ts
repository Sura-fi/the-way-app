import { db } from "@/lib/db";
import { apiFetch } from "@/lib/api";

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
export function syncPendingLogs(): Promise<void> {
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
