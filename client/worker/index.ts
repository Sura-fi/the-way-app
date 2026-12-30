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

// ── After an update: renew the pages kept for offline use ──
// Every page that was opened is kept so it also opens without internet. Those
// copies outlive an update, and each one starts the version it came from. An
// older version must not run beside a newer one: it treats the newer version's
// confession list as unknown and deletes it (isUsable in lib/confession.ts).
//
// install: this version is arriving, so there is internet. Fetch those pages
//   again and put them aside. A page that can't be fetched is left out.
// activate: this version takes over. Swap the pages in and drop the old ones.
//   Requests wait while this runs, so it only touches the phone's own storage.
//
// The names are next-pwa's. The "rsc" ones hold what a tap on a link loads: the
// next page's content without the whole document (told apart by its headers).
const PAGE_CACHES = ["pages", "start-url", "pages-rsc", "pages-rsc-prefetch"];
const aside = (name: string) => `renewed-${name}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all(
      PAGE_CACHES.map(async (name) => {
        await caches.delete(aside(name)); // left over from an update that didn't finish
        if (!(await caches.has(name))) return;
        const renewed = await caches.open(aside(name));
        const kept = await (await caches.open(name)).keys();
        await Promise.all(
          kept.map(async (request) => {
            try {
              const page = await fetch(request.url, { headers: request.headers, cache: "no-store" });
              if (page.ok && !page.redirected) await renewed.put(request, page);
            } catch {
              // no internet after all: this page is left out
            }
          })
        );
      })
    ).catch(() => {}) // never keep the update itself from installing
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        PAGE_CACHES.map(async (name) => {
          await caches.delete(name);
          if (!(await caches.has(aside(name)))) return;
          const [renewed, pages] = await Promise.all([caches.open(aside(name)), caches.open(name)]);
          for (const request of await renewed.keys()) {
            const page = await renewed.match(request);
            if (page) await pages.put(request, page);
          }
          await caches.delete(aside(name));
        })
      );
    })()
  );
});
