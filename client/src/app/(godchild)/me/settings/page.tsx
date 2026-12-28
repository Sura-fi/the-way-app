"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { NotificationSettingsCard } from "@/components/app/NotificationSettingsCard";

/** Me → Notifications: phone notifications on this device (Telegram and reminders join in later phases). */
export default function NotificationSettingsPage() {
  const { t } = useLocale();

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center gap-2">
        <Link
          href="/me"
          aria-label={t("notify.back")}
          className="-ml-2 rounded-lg p-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-ethiopic text-2xl font-bold">{t("notify.title")}</h1>
      </div>
      <NotificationSettingsCard />
    </div>
  );
}
