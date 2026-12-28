"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, HeartHandshake, ScrollText } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import {
  AnswerButtons,
  BackHeader,
  CategoryChecklist,
  PersonalNotes,
  categoryLabel,
  partLabel,
} from "@/components/app/confession/parts";
import { ExaminationIcon, IconMedallion } from "@/components/app/confession/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { contentStatus } from "@/data/confession/status";
import type { CategoryId } from "@/data/confession/types";
import { useConfession } from "@/hooks/useConfession";
import { type Answer, categoryStarts, partsFor } from "@/lib/confession";
import { cn } from "@/lib/utils";

/**
 * Step 2: one question at a time, resuming where the person stopped.
 * Shows a short "Part n" screen before each category and, once everything is
 * answered, the completion screen with the optional reflection.
 */
export default function ConfessionQuestionsPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am";
  const router = useRouter();
  const { session, questions, loading, dispatch } = useConfession();
  const [introSeen, setIntroSeen] = useState<number | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace("/confession");
    else if (session.status === "saved") router.replace("/confession/report");
  }, [loading, session, router]);

  const starts = useMemo(() => categoryStarts(questions), [questions]);
  const index = session?.currentIndex ?? 0;

  // A new question appears at the top of the screen
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, introSeen]);

  if (loading || !session || session.status === "saved") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  const total = questions.length;
  const question = questions[index];
  const parts = partsFor(session); // Married and servants have their own parts first
  const partCount = String(parts.length);
  const categoriesBefore = (i: number) =>
    new Set<CategoryId>(parts.slice(0, parts.indexOf(questions[i].category)));
  const answer = (value: Answer) => dispatch({ type: "answer", questionId: question.id, answer: value });
  const previous = () => dispatch({ type: "previous" });

  const header = (
    <BackHeader href="/confession" title={t("confession.examination")} backLabel={t("confession.back")}>
      {contentStatus(lang) !== "approved" && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
    </BackHeader>
  );

  // ── All answered: every part ticked, personal notes, create the list ──
  if (index >= total) {
    return (
      <div className="space-y-5 pb-4">
        {header}
        <h2 className={cn("text-center text-xl font-bold text-primary", ethiopic && "font-ethiopic")}>
          {t("confession.done_title").replace("{n}", partCount)}
        </h2>
        <CategoryChecklist parts={parts} done={new Set(parts)} t={t} ethiopic={ethiopic} />
        <Card>
          <CardContent className="p-4">
            <PersonalNotes
              session={session}
              onChange={(field, text) => dispatch({ type: "reflect", field, text })}
              t={t}
              ethiopic={ethiopic}
            />
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" size="touch" onClick={previous}>
            <ChevronLeft />
            {t("confession.previous")}
          </Button>
          <Button size="touch" onClick={() => router.push("/confession/report")}>
            <ScrollText />
            {t("confession.create_list")}
          </Button>
        </div>
      </div>
    );
  }

  // ── Before each part: what's done, what's next ──
  const showIntro = starts.has(index) && !session.answers[question.id] && introSeen !== index;
  if (showIntro) {
    const category = question.category;
    const first = index === 0;
    return (
      <div className="space-y-5 pb-4">
        {header}
        <div className={cn("flex flex-col items-center gap-2 text-center", ethiopic && "font-ethiopic")}>
          <IconMedallion>
            <ExaminationIcon />
          </IconMedallion>
          <h2 className="text-xl font-bold text-primary">
            {first
              ? t("confession.intro_title").replace("{n}", partCount)
              : t("confession.part_done").replace("{n}", String(parts.indexOf(category)))}
          </h2>
          {first && <p className="text-sm text-muted-foreground">{t("confession.intro_body").replace("{n}", partCount)}</p>}
        </div>
        <CategoryChecklist parts={parts} done={categoriesBefore(index)} current={category} t={t} ethiopic={ethiopic} />
        <p className={cn("text-center", ethiopic && "font-ethiopic")}>
          <span className="block text-sm text-muted-foreground">{t("confession.next_part")}</span>
          <span className="block font-semibold text-primary">
            {partLabel(t, category, parts)}: {categoryLabel(t, category)}
          </span>
        </p>
        <div className={cn("grid gap-3", first ? "grid-cols-1" : "grid-cols-2")}>
          {!first && (
            <Button variant="outline" size="touch" onClick={previous}>
              <ChevronLeft />
              {t("confession.previous")}
            </Button>
          )}
          <Button size="touch" onClick={() => setIntroSeen(index)}>
            {t("confession.begin")}
          </Button>
        </div>
      </div>
    );
  }

  // ── One question ──
  return (
    <div className="space-y-4 pb-4">
      {header}

      <div className="space-y-2">
        <div className={cn("flex items-baseline justify-between gap-3 text-sm", ethiopic && "font-ethiopic")}>
          <span className="font-semibold text-primary">
            {partLabel(t, question.category, parts)} · {categoryLabel(t, question.category)}
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {t("confession.question_of").replace("{current}", String(index + 1)).replace("{total}", String(total))}
          </span>
        </div>
        <Progress value={(index / total) * 100} aria-label={t("confession.examination")} />
      </div>

      <div key={question.id} className="space-y-4 duration-200 animate-in fade-in-0 slide-in-from-right-4">
        <Card>
          <CardContent className={cn("space-y-4 p-5", ethiopic && "font-ethiopic")}>
            {question.topic && (
              <div>
                <p className="text-xs text-muted-foreground">{t("confession.related_to")}</p>
                <p className="font-semibold text-destructive">{question.topic[lang]}</p>
              </div>
            )}
            {question.commandment && (
              <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm text-primary">
                <span className="font-semibold">{t("confession.commandment")}:</span> {question.commandment[lang]}
              </p>
            )}
            <p className="whitespace-pre-line text-lg font-medium leading-relaxed">{question.question[lang]}</p>
            {question.note && (
              <p className="whitespace-pre-line border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground">
                {question.note[lang]}
              </p>
            )}
            {question.support && (
              <p className="flex gap-2.5 rounded-lg bg-primary/10 p-3 text-sm leading-relaxed">
                <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{question.support[lang]}</span>
              </p>
            )}
            {/* The client's items already read "I have…": only show the list wording when it differs */}
            {question.summary[lang] !== question.question[lang] && (
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">{t("confession.in_your_list")}</p>
                <p className="text-sm text-destructive/90">{question.summary[lang]}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <AnswerButtons
          value={session.answers[question.id]}
          onAnswer={answer}
          asksDuty={question.asksDuty}
          t={t}
          ethiopic={ethiopic}
        />

        {question.refs.length > 0 && (
          <div className="space-y-2">
            <p className={cn("text-sm font-semibold", ethiopic && "font-ethiopic")}>{t("confession.refs")}</p>
            <div className="flex flex-wrap gap-2">
              {question.refs.map((ref) => (
                <Badge key={ref.en} variant="secondary" className={cn("font-normal", ethiopic && "font-ethiopic")}>
                  {ref[lang]}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      <Button variant="outline" size="touch" className="w-full" onClick={previous} disabled={index === 0}>
        <ChevronLeft />
        {t("confession.previous")}
      </Button>
    </div>
  );
}
