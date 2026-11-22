// ── Phone notifications (Web Push) on this device ──
// Turning them on: ask permission (only after a tap: browsers block or punish
// asking on page load) → the browser gets an address from its push service →
// we send that address to our server, which uses it to reach this phone.
// The service worker that shows the notifications is client/worker/index.ts.
//
// Every newer browser feature here is detected first: older phones simply see
// "not supported" and keep in-app messages (and, later, Telegram).

import { apiFetch } from "@/lib/api";

export type PushStatus =
  | "on" // subscribed on this device
  | "off" // supported, not subscribed
  | "denied" // the person blocked notifications in the browser
  | "ios-install" // iPhone/iPad: only works from the Home Screen app (iOS 16.4+)
  | "unsupported"; // this browser can't do Web Push (or no service worker, e.g. dev mode)

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isInstalledApp(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

function hasPushApis(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** This device's service worker, if there is one (none in `next dev`, where the PWA is off). */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!hasPushApis()) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

/**
 * Push permission: "granted" | "denied" | "prompt". The push-specific question
 * (pushManager.permissionState) is asked first; the general Notification
 * permission is the fallback for browsers without it.
 */
async function permission(reg: ServiceWorkerRegistration): Promise<PermissionState> {
  try {
    if (reg.pushManager.permissionState) return await reg.pushManager.permissionState({ userVisibleOnly: true });
  } catch {
    // Not available: fall back below
  }
  return Notification.permission === "default" ? "prompt" : Notification.permission;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** What the switch should show on this device. */
export async function pushStatus(): Promise<PushStatus> {
  if (!hasPushApis()) return isIos() && !isInstalledApp() ? "ios-install" : "unsupported";
  const reg = await registration();
  if (!reg) return "unsupported";
  if ((await permission(reg)) === "denied") return "denied";
  return (await reg.pushManager.getSubscription()) ? "on" : "off";
}

/** The server's public VAPID key as the bytes the browser wants. */
function keyBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length); // backed by a plain ArrayBuffer, as subscribe() wants
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Turns phone notifications on for this device. Must be called from a tap.
 * Returns the new status ("on", or why not).
 */
export async function enablePush(): Promise<PushStatus | "unavailable"> {
  const reg = await registration();
  if (!reg) return isIos() && !isInstalledApp() ? "ios-install" : "unsupported";

  if ((await permission(reg)) !== "granted") {
    const answer = await Notification.requestPermission();
    if (answer !== "granted" && (await permission(reg)) !== "granted") return answer === "denied" ? "denied" : "off";
  }

  const key = await apiFetch<{ publicKey: string } | undefined>("/api/notifications/vapid-key").catch(() => undefined);
  if (!key?.publicKey) return "unavailable"; // the server has no push keys

  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key.publicKey) }));
  const json = subscription.toJSON();
  await apiFetch("/api/notifications/subscription", {
    method: "POST",
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
  });
  return "on";
}

/** Turns phone notifications off for this device (the server forgets it too). */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await apiFetch("/api/notifications/subscription", {
    method: "DELETE",
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => {});
  await subscription.unsubscribe().catch(() => {});
}

/**
 * Signing out: tell the server to stop sending to this device while we still
 * have a session. Best effort and quick: logging out never waits on the network.
 */
export async function forgetPushOnServer(): Promise<void> {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await Promise.race([
      apiFetch("/api/notifications/subscription", {
        method: "DELETE",
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      }),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch {
    // Offline: the unsubscribe below still stops it (the push service then
    // answers "gone" and the server deletes the row on its next try)
  }
}

/**
 * Local data is being wiped (logout, or a different person signing in): this
 * device stops receiving the previous person's notifications. Talks only to
 * the push service, so it works without a session.
 */
export async function forgetPushOnDevice(): Promise<void> {
  try {
    const subscription = await currentSubscription();
    await subscription?.unsubscribe();
  } catch {
    // No push on this device: nothing to forget
  }
}
