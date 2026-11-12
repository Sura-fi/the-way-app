"use client";

import { CalendarClock } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";

// Placeholder — availability and bookings are built in Phase 8.
export default function SchedulePage() {
  const { t } = useLocale();

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">{t("priest.nav_schedule")}</h1>
      <ComingSoon icon={CalendarClock} title={t("priest.nav_schedule")} description={t("priest.schedule_soon")} />
    </div>
  );
}
