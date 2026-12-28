/**
 * The number on the installed app's icon (Badging API): how many of today's
 * 5 activities are still open. Supported on installed PWAs in Chrome/Edge
 * (Android, desktop) and iOS 16.4+; elsewhere this quietly does nothing.
 * The evening reminder sets the same number from the service worker.
 */
type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function setOpenActivitiesBadge(left: number): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as BadgeNavigator;
  try {
    const done = left > 0 ? nav.setAppBadge?.(left) : nav.clearAppBadge?.();
    // Some browsers reject when the app isn't installed or permission is missing.
    done?.catch(() => {});
  } catch {
    // Older browsers can throw instead of rejecting: nothing to do.
  }
}
