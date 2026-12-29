/// <reference lib="webworker" />
// ── Our part of the service worker ──
// next-pwa (@ducanh2912/next-pwa) compiles this file and loads it into the
// generated sw.js. A service worker keeps running when the app is closed, so
// it's what receives phone notifications (Web Push) and shows them.
//
// The flow: our server → the phone's push service (Google/Apple/Mozilla) →
// this worker wakes up with a "push" event → we show the notification. A tap
// sends a "notificationclick" event → we open the app on the right page.
//
// Checked with its own tsconfig (worker/tsconfig.json): service-worker types
// and page (DOM) types can't be loaded in the same program.

export {};
declare const self: ServiceWorkerGlobalScope;

interface PushPayload {
  kind?: string;
  title?: string;
  body?: string;
  url?: string;
  urgent?: boolean;
  badge?: number | null;
  tag?: string;
}

self.addEventListener("push", (event) => {
  let data: PushPayload = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }

  const title = data.title || "The Way";
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: data.body ?? "",
    // icon: the picture in the message. badge: the tiny one in Android's status
    // bar, where only the shape counts (Android paints it one colour), so it is
    // white on transparent. iPhones ignore both and show the Home Screen icon.
    icon: "/icons/icon-192x192.png",
    badge: "/icons/badge-96x96.png",
    tag: data.tag ?? data.kind ?? "the-way",
    data: { url: data.url ?? "/" },
    // Urgent: stays on screen until tapped, and vibrates
    requireInteraction: Boolean(data.urgent),
    renotify: Boolean(data.urgent),
    ...(data.urgent ? { vibrate: [300, 150, 300, 150, 600] } : {}),
  };

  const work: Promise<unknown>[] = [self.registration.showNotification(title, options)];

  // The number on the app icon (where the phone supports it)
  if (typeof data.badge === "number" && "setAppBadge" in navigator) {
    const nav = navigator as unknown as { setAppBadge(n: number): Promise<void>; clearAppBadge(): Promise<void> };
    work.push((data.badge > 0 ? nav.setAppBadge(data.badge) : nav.clearAppBadge()).catch(() => {}));
  }

  // Keep the worker alive until the notification is shown
  event.waitUntil(Promise.all(work));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data?.url as string) || "/", self.location.origin);

  event.waitUntil(
    (async () => {
      // An open window of the app: bring it forward and go to the page
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin === url.origin && "focus" in client) {
          await client.focus();
          if ("navigate" in client) await (client as WindowClient).navigate(url.href).catch(() => {});
          return;
        }
      }
      // Otherwise open the app there
      await self.clients.openWindow(url.href);
    })()
  );
});
