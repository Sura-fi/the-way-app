"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { BackHeader } from "@/components/app/confession/parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CONFESSION_INTRO } from "@/data/confession/intro";
import { contentStatus } from "@/data/confession/status";
import type { Bilingual } from "@/data/confession/types";
import { cn } from "@/lib/utils";

/** "About confession": the notice, the four steps of repentance and the rules of confession, from the client's planner. */
export default function ConfessionAboutPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am" && "font-ethiopic";
  const intro = CONFESSION_INTRO;

  const numbered = (items: Bilingual[]) => (
    <ol className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 rounded-lg bg-secondary/50 p-3">
          <span className="shrink-0 font-bold text-primary">{i + 1}.</span>
          <span>{item[lang]}</span>
        </li>
      ))}
    </ol>
  );

  const sections = [
    {
      id: "notice",
      title: intro.notice.title,
      body: intro.notice.paragraphs.map((p, i) => <p key={i}>{p[lang]}</p>),
    },
    {
      id: "steps",
      title: intro.steps.title,
      body: [<p key="lead">{intro.steps.lead[lang]}</p>, <div key="list">{numbered(intro.steps.items)}</div>],
    },
    { id: "rules", title: intro.rules.title, body: numbered(intro.rules.items) },
  ];

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.about_title")} backLabel={t("confession.back")}>
        {contentStatus(lang) !== "approved" && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
      </BackHeader>

      <Card>
        <CardContent className={cn("space-y-1.5 p-5 text-center", ethiopic)}>
          <p className="text-sm text-muted-foreground">{intro.opening[lang]}</p>
          {intro.notice.subtitle.map((line, i) => (
            <p key={i} className={cn(i === 0 ? "text-lg font-bold leading-snug text-primary" : "font-semibold")}>
              {line[lang]}
            </p>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="px-5 py-1">
          <Accordion type="single" collapsible defaultValue="notice">
            {sections.map((section, i) => (
              <AccordionItem key={section.id} value={section.id} className={i === sections.length - 1 ? "border-b-0" : ""}>
                <AccordionTrigger className={cn("text-base font-bold hover:no-underline", ethiopic)}>
                  {section.title[lang]}
                </AccordionTrigger>
                <AccordionContent className={cn("space-y-3 leading-relaxed", ethiopic)}>{section.body}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
