"use client";

import { Siren } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";

// Placeholder — urgent messages are built in Phase 7.
export default function UrgentPage() {
  const { t } = useLocale();

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">{t("priest.nav_urgent")}</h1>
      <ComingSoon icon={Siren} title={t("priest.nav_urgent")} description={t("priest.urgent_soon")} />
    </div>
  );
}
