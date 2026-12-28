"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronRight, Expand, HeartHandshake, Pencil, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale } from "@/components/providers/LocaleProvider";
import { IconMedallion, PrayerIcon } from "@/components/app/confession/icons";
import { BackHeader, ItemNote, PersonalNotes, categoryLabel, partLabel } from "@/components/app/confession/parts";
import { ReadingMode, enterFullscreen } from "@/components/app/confession/ReadingMode";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfession } from "@/hooks/useConfession";
import { groupByTopic, listFor, partsFor } from "@/lib/confession";
import { cn } from "@/lib/utils";

/** Step 3: the person's list. Summary (what they repent of) and every answer. */
export default function ConfessionReportPage() {
  const { t, locale } = useLocale();
  const lang = locale === "am" ? "am" : "en";
  const ethiopic = lang === "am";
  const router = useRouter();
  const { session, questions, loading, dispatch, remove } = useConfession();
  const [reading, setReading] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace("/confession");
    else if (session.status === "answering") router.replace("/confession/questions");
  }, [loading, session, router]);

  if (loading || !session || session.status === "answering") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const saved = session.status === "saved";
  const parts = partsFor(session); // Married and servants have their own parts first
  const font = ethiopic && "font-ethiopic";
  const setNote = (questionId: string, text: string) => dispatch({ type: "note", questionId, text });
  const expiresOn = new Date(session.expiresAt).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const save = () => {
    dispatch({ type: "save" });
    toast.success(t("confession.saved_toast"));
  };

  const destroy = async () => {
    await remove();
    toast(t("confession.deleted_toast"));
    router.replace("/confession");
  };

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.list_title")} backLabel={t("confession.back")}>
        {saved && (
          <Badge variant="success" className="gap-1">
            <Check className="h-3 w-3" />
            {t("confession.saved_badge")}
          </Badge>
        )}
      </BackHeader>

      <Button
        variant="outline"
        size="touch"
        className="h-auto w-full justify-start gap-3 py-3 text-left"
        onClick={() => {
          enterFullscreen();
          setReading(true);
        }}
      >
        <Expand className="text-primary" />
        <span className={cn("min-w-0", font)}>
          <span className="block font-semibold">{t("confession.reading_mode")}</span>
          <span className="block whitespace-normal text-xs font-normal text-muted-foreground">
            {t("confession.reading_hint")}
          </span>
        </span>
      </Button>

      <Tabs defaultValue="summary">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="summary" className={cn(font)}>
            {t("confession.tab_summary")}
          </TabsTrigger>
          <TabsTrigger value="detailed" className={cn(font)}>
            {t("confession.tab_detailed")}
          </TabsTrigger>
        </TabsList>

        {/* ── Summary: only what they repent of, by topic, with notes ── */}
        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardContent className="px-4 py-1">
              <Accordion type="multiple" defaultValue={[...parts]}>
                {parts.map((category, ci) => {
                  const groups = listFor(session, category);
                  const count = groups.reduce((n, g) => n + g.questions.length, 0);
                  return (
                    <AccordionItem key={category} value={category} className={ci === parts.length - 1 ? "border-b-0" : ""}>
                      <AccordionTrigger className={cn("hover:no-underline", font)}>
                        <span className="flex flex-col items-start text-left">
                          <span className="text-xs font-normal text-muted-foreground">{partLabel(t, category, parts)}</span>
                          <span className="font-semibold text-destructive">{categoryLabel(t, category)}</span>
                        </span>
                        <Badge variant="secondary" className="ml-auto mr-2 tabular-nums">
                          {count}
                        </Badge>
                      </AccordionTrigger>
                      <AccordionContent className={cn("space-y-4", font)}>
                        {groups.length === 0 ? (
                          <p className="text-muted-foreground">{t("confession.nothing_marked")}</p>
                        ) : (
                          groups.map((group) => (
                            <section key={group.key} className="space-y-2">
                              {group.topic && (
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                  {group.topic[lang]}
                                </h3>
                              )}
                              <ul className="space-y-3">
                                {group.questions.map((q) => (
                                  <li key={q.id} className="space-y-1">
                                    <p className="flex gap-2 text-[0.95rem]">
                                      <span className="text-primary" aria-hidden>
                                        –
                                      </span>
                                      <span className="whitespace-pre-line">{q.summary[lang]}</span>
                                    </p>
                                    {q.support && (
                                      <p className="ml-4 flex gap-2 rounded-lg bg-primary/10 p-2.5 text-xs leading-relaxed">
                                        <HeartHandshake className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                                        <span>{q.support[lang]}</span>
                                      </p>
                                    )}
                                    <div className="pl-4">
                                      <ItemNote
                                        note={session.notes[q.id] ?? ""}
                                        onChange={(text) => setNote(q.id, text)}
                                        t={t}
                                        ethiopic={ethiopic}
                                      />
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </section>
                          ))
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>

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
        </TabsContent>

        {/* ── Every question with the answer given ── */}
        <TabsContent value="detailed">
          <Card>
            <CardContent className="px-4 py-1">
              <Accordion type="multiple" defaultValue={[parts[0]]}>
                {parts.map((category, ci) => (
                  <AccordionItem key={category} value={category} className={ci === parts.length - 1 ? "border-b-0" : ""}>
                    <AccordionTrigger className={cn("hover:no-underline", font)}>
                      <span className="flex flex-col items-start text-left">
                        <span className="text-xs font-normal text-muted-foreground">{partLabel(t, category, parts)}</span>
                        <span className="font-semibold">{categoryLabel(t, category)}</span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className={cn("space-y-5", font)}>
                      {groupByTopic(questions.filter((q) => q.category === category)).map((group) => (
                        <section key={group.key} className="space-y-3">
                          {group.topic && (
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              {group.topic[lang]}
                            </h3>
                          )}
                          {group.questions.map((q) => {
                            const value = session.answers[q.id];
                            return (
                              <div key={q.id} className="space-y-2 rounded-lg bg-secondary/40 p-3">
                                <p className="whitespace-pre-line text-[0.95rem]">{q.question[lang]}</p>
                                <div className="flex flex-wrap items-center gap-2">
                                  {value && (
                                    <Badge
                                      variant={value === "righteous" ? "success" : "destructive"}
                                      className="font-semibold"
                                    >
                                      {t(`confession.${value}`)}
                                    </Badge>
                                  )}
                                  {q.refs.map((ref) => (
                                    <span key={ref.en} className="text-xs text-primary">
                                      {ref[lang]}
                                    </span>
                                  ))}
                                </div>
                                {value === "repenting" && (
                                  <ItemNote
                                    note={session.notes[q.id] ?? ""}
                                    onChange={(text) => setNote(q.id, text)}
                                    t={t}
                                    ethiopic={ethiopic}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </section>
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {saved && (
        <Link
          href="/confession/prayers#after"
          className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-secondary/40"
        >
          <IconMedallion size="md">
            <PrayerIcon />
          </IconMedallion>
          <span className={cn("min-w-0 flex-1", font)}>
            <span className="block font-semibold">{t("confession.after_title")}</span>
            <span className="block text-xs text-muted-foreground">{t("confession.after_hint")}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      <p className={cn("text-center text-xs leading-relaxed text-destructive", font)}>
        {t("confession.expiry_note").replace("{date}", expiresOn)}
      </p>

      {/* One per row: side by side, "Save for my confession" is wider than half a phone */}
      <div className="grid gap-3">
        {!saved && (
          <Button size="touch" onClick={save}>
            <Save />
            {t("confession.save")}
          </Button>
        )}
        {!saved && (
          <Button variant="outline" size="touch" onClick={() => router.push("/confession/questions")}>
            <Pencil />
            {t("confession.change_answers")}
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="touch" className="text-destructive hover:text-destructive">
              <Trash2 />
              {t("confession.delete")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className={cn(font)}>{t("confession.delete_title")}</AlertDialogTitle>
              <AlertDialogDescription className={cn(font)}>{t("confession.delete_body")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("confession.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => void destroy()}
              >
                {t("confession.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <ReadingMode open={reading} onOpenChange={setReading} session={session} t={t} lang={lang} />
    </div>
  );
}
