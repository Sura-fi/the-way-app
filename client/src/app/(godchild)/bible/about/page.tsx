"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";
import { BIBLE_PLAN_INTRO } from "@/data/biblePlanIntro";
import { cn } from "@/lib/utils";

/** "About this plan": the introduction from the plan's PDF (4 sections + closing verse). */
export default function BibleAboutPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const intro = BIBLE_PLAN_INTRO;
  const ethiopic = lang === "am" && "font-ethiopic";

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center gap-2">
        <Link
          href="/bible"
          aria-label={t("bible.back")}
          className="-ml-2 rounded-lg p-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-ethiopic text-2xl font-bold">{t("bible.about")}</h1>
      </div>

      <Card>
        <CardContent className="space-y-2 p-5 text-center">
          <p className={cn("text-sm text-muted-foreground", ethiopic)}>{intro.blessing[lang]}</p>
          <p className={cn("text-lg font-bold leading-snug text-primary", ethiopic)}>{intro.title[lang]}</p>
          <p className={cn("font-semibold", ethiopic)}>{intro.subtitle[lang]}</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="px-5 py-1">
          <Accordion type="single" collapsible defaultValue="section-0">
            {intro.sections.map((section, si) => (
              <AccordionItem key={si} value={`section-${si}`} className={si === intro.sections.length - 1 ? "border-b-0" : ""}>
                <AccordionTrigger className={cn("text-base font-bold hover:no-underline", ethiopic)}>
                  <span>
                    <span className="mr-2 text-primary">{si + 1}.</span>
                    {section.title[lang]}
                  </span>
                </AccordionTrigger>
                <AccordionContent className={cn("space-y-3 leading-relaxed", ethiopic)}>
                  {section.blocks.map((block, bi) =>
                    block.kind === "p" ? (
                      <p key={bi}>{block.text[lang]}</p>
                    ) : (
                      <div key={bi} className="flex gap-2 rounded-lg bg-secondary/50 p-3">
                        <span className="shrink-0 font-bold text-primary">{block.marker[lang]}</span>
                        <p>
                          {block.lead && <strong className="font-semibold">{block.lead[lang]}</strong>}
                          {block.lead && (lang === "am" ? " - " : ": ")}
                          {block.text[lang]}
                        </p>
                      </div>
                    )
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      <figure className="space-y-1 px-4 text-center">
        <blockquote className={cn("text-lg font-semibold leading-snug", ethiopic)}>
          {intro.closing.verse[lang]}
        </blockquote>
        <figcaption className="text-sm text-muted-foreground">{intro.closing.reference[lang]}</figcaption>
      </figure>

      <p className={cn("rounded-lg border border-dashed p-3 text-xs leading-relaxed text-muted-foreground", ethiopic)}>
        {intro.editionNote[lang]}
      </p>
    </div>
  );
}
