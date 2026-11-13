// ── Where the confession session is kept: this phone's IndexedDB, nowhere else ──
import { db } from "@/lib/db";
// Only the db and a type: app start imports this file (lib/localData.ts) on every
// page, so it must not pull in the questions.
import type { ConfessionSession } from "@/lib/confession";

/**
 * Deletes sessions whose 7 days are over. Runs when the app starts and when
 * the Confession tab opens (a closed app can't delete anything, so an expired
 * session is also never shown: see useConfession).
 */
export async function purgeExpiredConfession(now = new Date()): Promise<void> {
  try {
    await db.confession.where("expiresAt").belowOrEqual(now.toISOString()).delete();
  } catch {
    // IndexedDB unavailable (e.g. some private modes): nothing is stored either
  }
}

/** The stored session, or null. The caller checks it's still usable (isUsable). */
export async function loadSession(): Promise<ConfessionSession | null> {
  return (await db.confession.get("current")) ?? null;
}

/** Starts a session (replacing any other: one per phone). */
export async function createSession(session: ConfessionSession): Promise<void> {
  await db.confession.put(session);
}

/**
 * Saves a change to the session, but only while it still exists. A change
 * waiting to be written must never bring back a session that was deleted in
 * the meantime: by logout (clearLocalData), Delete or expiry.
 */
export async function updateSession(session: ConfessionSession): Promise<void> {
  await db.transaction("rw", db.confession, async () => {
    if (await db.confession.get(session.id)) await db.confession.put(session);
  });
}

export async function deleteSession(): Promise<void> {
  await db.confession.delete("current");
}
