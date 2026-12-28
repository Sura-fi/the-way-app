"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { useLocale } from "@/components/providers/LocaleProvider";

/** What the server's in-app channel sends (InAppChannel.cs). */
interface InAppNotification {
  kind: string;
  title: { am: string; en: string };
  body: { am: string; en: string };
  url: string;
  urgent: boolean;
}

/**
 * The app is open, so the server sends notifications here instead of to the
 * phone's notification tray (no duplicates): each one becomes a toast with an
 * Open button. Mounted once in each role's layout.
 */
export function NotificationListener() {
  const { t, locale } = useLocale();
  const router = useRouter();

  useHubEvent<InAppNotification>("Notification", (n) => {
    if (n.kind === "urgent") return; // UrgentAlert shows these full screen
    const lang = locale === "am" ? "am" : "en";
    const show = n.urgent ? toast.error : toast;
    show(n.title[lang], {
      description: n.body[lang],
      duration: n.urgent ? Infinity : 8000,
      action: n.url ? { label: t("notify.open"), onClick: () => router.push(n.url) } : undefined,
    });
  });

  return null;
}
