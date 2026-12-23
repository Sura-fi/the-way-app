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

  // A numbered list; an item with a title (the four steps) shows it in bold above its text
  const numbered = (items: { title?: Bilingual; text: Bilingual }[]) => (
    <ol className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 rounded-lg bg-secondary/50 p-3">
          <span className="shrink-0 font-bold text-primary">{i + 1}.</span>
          <span className="space-y-1">
            {item.title && <span className="block font-semibold">{item.title[lang]}</span>}
            <span className="block">{item.text[lang]}</span>
          </span>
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
    { id: "rules", title: intro.rules.title, body: numbered(intro.rules.items.map((text) => ({ text }))) },
  ];

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.about_title")} backLabel={t("confession.back")}>
        {contentStatus(lang) !== "approved" && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
      </BackHeader>

      <Card>
        <CardContent className={cn("p-5 text-center", ethiopic)}>
          <p className="font-semibold leading-snug text-primary">{intro.opening[lang]}</p>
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
