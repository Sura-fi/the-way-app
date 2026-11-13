"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { IconMedallion, PrayerIcon } from "@/components/app/confession/icons";
import { BackHeader } from "@/components/app/confession/parts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CONFESSION_CONTENT_IS_DRAFT, PRAYERS } from "@/data/confession/prayers";
import { cn } from "@/lib/utils";

export default function ConfessionPrayersPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am" && "font-ethiopic";

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.prayers")} backLabel={t("confession.back")}>
        {CONFESSION_CONTENT_IS_DRAFT && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
      </BackHeader>

      <div className="flex flex-col items-center gap-2 pt-1">
        <IconMedallion>
          <PrayerIcon />
        </IconMedallion>
        <p className={cn("text-sm text-muted-foreground", ethiopic)}>{t("confession.prayers_hint")}</p>
      </div>

      {PRAYERS.map((prayer) => (
        <Card key={prayer.title.en}>
          <CardContent className={cn("space-y-2 p-5", ethiopic)}>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{prayer.title[lang]}</p>
            <p className="text-lg font-semibold leading-relaxed">{prayer.text[lang]}</p>
            {prayer.ref && <p className="text-sm text-primary">{prayer.ref[lang]}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
