"use client";

import { BookOpen } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";

// Placeholder — the yearly Bible reading plan is built in Phase 3.
export default function BiblePage() {
  const { t } = useLocale();

  return (
    <div className="space-y-6">
      <h1 className="font-ethiopic text-2xl font-bold">{t("bible.title")}</h1>
      <ComingSoon icon={BookOpen} title={t("bible.title")} description={t("bible.soon")} />
    </div>
  );
}
