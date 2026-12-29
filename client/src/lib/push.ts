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

// Set while this device moves to a new server key (see register): if that stops
// halfway, repairPush() knows notifications were on and finishes the move.
const RENEWING_KEY = "theway_push_renewing";

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** What the switch should show on this device. */
export async function pushStatus(): Promise<PushStatus> {
  if (!hasPushApis()) return isIos() && !isInstalledApp() ? "ios-install" : "unsupported";
  await repairing; // mid-repair there is briefly no subscription: don't show "off"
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

/** Was this subscription made with this server key? (Yes, if the browser can't say.) */
function madeWith(subscription: PushSubscription, key: Uint8Array): boolean {
  const used = subscription.options?.applicationServerKey;
  if (!used) return true;
  const bytes = new Uint8Array(used);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

/**
 * Gets this device's subscription for the server's key and saves it there.
 * A subscription belongs to the key it was made with: after the server's keys
 * are replaced, the push service refuses everything sent to the old one, so it
 * has to be thrown away and made again.
 */
async function register(reg: ServiceWorkerRegistration, publicKey: string): Promise<void> {
  const key = keyBytes(publicKey);
  let subscription = await reg.pushManager.getSubscription();
  if (subscription && !madeWith(subscription, key)) {
    localStorage.setItem(RENEWING_KEY, "1");
    await apiFetch("/api/notifications/subscription", {
      method: "DELETE",
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {}); // a leftover is deleted once the push service answers "gone"
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = subscription.toJSON();
  await apiFetch("/api/notifications/subscription", {
    method: "POST",
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
  });
  localStorage.removeItem(RENEWING_KEY);
}

let repairing: Promise<void> | null = null;

/**
 * Runs when the app opens (NotificationListener). If notifications are on here,
 * makes sure the server can still reach this device: moves it to the server's
 * current key, and saves it again in case the server lost it. Never asks for
 * permission, and never turns on what the person turned off.
 */
export function repairPush(): Promise<void> {
  repairing ??= (async () => {
    try {
      const reg = await registration();
      if (!reg || (await permission(reg)) !== "granted") return;
      if (!(await reg.pushManager.getSubscription()) && !localStorage.getItem(RENEWING_KEY)) return;
      const key = await apiFetch<{ publicKey: string } | undefined>("/api/notifications/vapid-key");
      if (key?.publicKey) await register(reg, key.publicKey);
    } catch {
      // Offline, or the phone refused: tried again the next time the app opens
    }
  })().finally(() => {
    repairing = null;
  });
  return repairing;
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

  await register(reg, key.publicKey);
  return "on";
}

/** Turns phone notifications off for this device (the server forgets it too). */
export async function disablePush(): Promise<void> {
  localStorage.removeItem(RENEWING_KEY);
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
    localStorage.removeItem(RENEWING_KEY);
    const subscription = await currentSubscription();
    await subscription?.unsubscribe();
  } catch {
    // No push on this device: nothing to forget
  }
}
