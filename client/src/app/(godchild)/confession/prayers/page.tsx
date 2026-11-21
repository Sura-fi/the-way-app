"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { IconMedallion, PrayerIcon } from "@/components/app/confession/icons";
import { BackHeader } from "@/components/app/confession/parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CLOSING, type ConfessionPrayer, PRAYERS_BEFORE, PRAYER_AFTER, PSALMS_AFTER } from "@/data/confession/prayers";
import { contentStatus } from "@/data/confession/status";
import { cn } from "@/lib/utils";

/** The client's prayers: before confession (a prayer and three Psalms) and after it. */
export default function ConfessionPrayersPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am" && "font-ethiopic";

  const prayers = PRAYERS_BEFORE.filter((p) => !p.psalm);
  const psalms = PRAYERS_BEFORE.filter((p) => p.psalm);

  const prayerCard = (prayer: ConfessionPrayer) => (
    <Card key={prayer.id} id={prayer.id}>
      <CardContent className={cn("space-y-2 p-5", ethiopic)}>
        <h3 className="text-sm font-semibold text-primary">{prayer.title[lang]}</h3>
        {prayer.lines.map((line, i) => (
          <p key={i} className="leading-relaxed">
            {line[lang]}
          </p>
        ))}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.prayers")} backLabel={t("confession.back")}>
        {contentStatus(lang) !== "approved" && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
      </BackHeader>

      <div className="flex flex-col items-center gap-2 pt-1">
        <IconMedallion>
          <PrayerIcon />
        </IconMedallion>
        <p className={cn("text-sm text-muted-foreground", ethiopic)}>{t("confession.prayers_hint")}</p>
      </div>

      {/* ── Before confession ── */}
      <section className="space-y-3">
        <h2 className={cn("text-xs font-semibold uppercase tracking-wider text-muted-foreground", ethiopic)}>
          {t("confession.before_title")}
        </h2>
        {prayers.map(prayerCard)}
        <Card>
          <CardContent className="px-5 py-1">
            <Accordion type="multiple">
              {psalms.map((psalm, i) => (
                <AccordionItem key={psalm.id} value={psalm.id} id={psalm.id} className={i === psalms.length - 1 ? "border-b-0" : ""}>
                  <AccordionTrigger className={cn("font-semibold hover:no-underline", ethiopic)}>{psalm.title[lang]}</AccordionTrigger>
                  <AccordionContent className={cn("space-y-2 text-[0.95rem] leading-relaxed", ethiopic)}>
                    {psalm.lines.map((verse, k) => (
                      <p key={k}>{verse[lang]}</p>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </section>

      {/* ── After confession (the saved list links here) ── */}
      <section id="after" className="scroll-mt-20 space-y-3">
        <h2 className={cn("text-xs font-semibold uppercase tracking-wider text-muted-foreground", ethiopic)}>
          {t("confession.after_title")}
        </h2>
        {prayerCard(PRAYER_AFTER)}
        <p className={cn("rounded-lg bg-secondary/50 p-3 text-center text-sm font-medium", ethiopic)}>{PSALMS_AFTER[lang]}</p>
        <p className={cn("text-center text-sm font-semibold text-primary", ethiopic)}>{CLOSING[lang]}</p>
      </section>
    </div>
  );
}
