import { apiFetch } from "@/lib/api";

// Last preferences successfully sent to the server. Stored so we only call the
// API when something actually changed (new phone, travel abroad, language switch).
// Listed in localData.ts PER_USER_KEYS, so it is cleared on logout / user switch.
export const PREFS_SENT_KEY = "theway_prefs_sent";

/** The device's IANA time zone, e.g. "Africa/Addis_Ababa", or null if the browser can't tell. */
export function getDeviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null; // very old browsers: the server keeps its default (Addis Ababa)
  }
}

/**
 * Tell the server this user's time zone and language, so reminders arrive at the
 * right local time and notifications are written in their language.
 * Silent and best-effort: on failure it simply retries on the next app start.
 */
export async function syncPreferences(locale: string): Promise<void> {
  const timeZone = getDeviceTimeZone();
  const prefs = JSON.stringify(timeZone ? { timeZone, locale } : { locale });
  if (localStorage.getItem(PREFS_SENT_KEY) === prefs) return; // unchanged

  try {
    await apiFetch("/api/auth/preferences", { method: "PUT", body: prefs });
    localStorage.setItem(PREFS_SENT_KEY, prefs);
  } catch {
    // Offline or server unreachable — try again next time
  }
}
