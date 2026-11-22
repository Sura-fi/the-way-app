import { db } from "@/lib/db";
import { clearAuth } from "@/lib/auth";
import { purgeExpiredConfession } from "@/lib/confessionStore";
import { forgetPushOnDevice } from "@/lib/push";

// ── Who owns the data on this phone? ────────────
// Local data (offline logs, caches, and later the confession planner) belongs
// to one person. We remember whose it is so that:
//   • the SAME person logging back in (e.g. after their session expired)
//     keeps their unsynced offline logs, which then sync, and
//   • a DIFFERENT person logging in starts from a clean slate and can never
//     read or upload someone else's data.
const OWNER_KEY = "theway_data_owner";

// localStorage keys that belong to the signed-in person. Device preferences
// such as "theway_locale" are deliberately NOT listed: they survive logout.
const PER_USER_KEYS = [
  "theway_cached_quote",
  "theway_notified_reviews",
  "theway_prefs_sent",
  OWNER_KEY,
];

/**
 * The single place that wipes everything personal stored on this device:
 * every Dexie table, per-user localStorage keys and the stored login.
 * New features that keep data locally only need to use Dexie or add their key
 * to PER_USER_KEYS, and logout will erase it automatically.
 */
export async function clearLocalData(): Promise<void> {
  // This phone stops receiving the previous person's notifications
  await forgetPushOnDevice();
  await Promise.all(db.tables.map((table) => table.clear()));
  if (typeof window !== "undefined") {
    PER_USER_KEYS.forEach((key) => localStorage.removeItem(key));
  }
  clearAuth();
}

/**
 * Call right after a successful login/register, before saving the new session.
 * Keeps the local data if it belongs to this same person, otherwise wipes it.
 */
export async function prepareLocalDataFor(userId: string | null): Promise<void> {
  const owner = typeof window !== "undefined" ? localStorage.getItem(OWNER_KEY) : null;
  if (!userId || owner !== userId) {
    await clearLocalData();
  }
  if (userId && typeof window !== "undefined") {
    localStorage.setItem(OWNER_KEY, userId);
  }
}

/**
 * Deletes local data whose time is up (today: confession lists older than
 * 7 days). Called on every app start, including the login page, so an expired
 * list is gone even if its owner never signs in again.
 */
export async function purgeExpiredLocalData(): Promise<void> {
  await purgeExpiredConfession();
}
