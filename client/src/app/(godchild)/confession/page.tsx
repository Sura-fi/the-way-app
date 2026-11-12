"use client";

import { HeartHandshake } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";

// Placeholder — the confession planner is built in Phase 4.
export default function ConfessionPage() {
  const { t } = useLocale();

  return (
    <div className="space-y-6">
      <h1 className="font-ethiopic text-2xl font-bold">{t("confession.title")}</h1>
      <ComingSoon icon={HeartHandshake} title={t("confession.title")} description={t("confession.soon")} />
    </div>
  );
}
