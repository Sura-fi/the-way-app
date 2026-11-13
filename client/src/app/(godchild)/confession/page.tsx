"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ClipboardList, HandHeart, Lock, PenLine, RotateCcw } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { expiryText } from "@/components/app/confession/parts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CONFESSION_CONTENT_IS_DRAFT } from "@/data/confession/prayers";
import { useConfession } from "@/hooks/useConfession";
import { daysLeft } from "@/lib/confession";
import { cn } from "@/lib/utils";

/** Confession tab home: prayers · start/continue · the saved list. */
export default function ConfessionHomePage() {
  const { t, locale } = useLocale();
  const ethiopic = locale === "am" && "font-ethiopic";
  const router = useRouter();
  const { session, questions, loading, remove } = useConfession();
  const [confirmNew, setConfirmNew] = useState(false);

  const startNew = async () => {
    await remove();
    router.push("/confession/new");
  };

  const tile =
    "flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-4 text-center shadow-sm transition-colors hover:bg-secondary/40";
  const icon = "flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary";

  // The second tile: start, or carry on with the current session
  const inProgress = session && session.status !== "saved";
  const progressTile = inProgress ? (
    <Link href={session.status === "answering" ? "/confession/questions" : "/confession/report"} className={tile}>
      <span className={icon}>
        <PenLine className="h-6 w-6" />
      </span>
      <span className={cn("font-semibold", ethiopic)}>{t("confession.continue")}</span>
      <span className={cn("text-xs text-muted-foreground", ethiopic)}>
        {session.status === "answering"
          ? t("confession.question_of")
              .replace("{current}", String(session.currentIndex + 1))
              .replace("{total}", String(questions.length))
          : t("confession.ready_to_review")}
      </span>
    </Link>
  ) : session ? (
    // A saved list exists: starting again replaces it, so ask first
    <button type="button" onClick={() => setConfirmNew(true)} className={tile}>
      <span className={icon}>
        <PenLine className="h-6 w-6" />
      </span>
      <span className={cn("font-semibold", ethiopic)}>{t("confession.start")}</span>
      <span className={cn("text-xs text-muted-foreground", ethiopic)}>{t("confession.start_hint")}</span>
    </button>
  ) : (
    <Link href="/confession/new" className={tile}>
      <span className={icon}>
        <PenLine className="h-6 w-6" />
      </span>
      <span className={cn("font-semibold", ethiopic)}>{t("confession.start")}</span>
      <span className={cn("text-xs text-muted-foreground", ethiopic)}>{t("confession.start_hint")}</span>
    </Link>
  );

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-ethiopic text-2xl font-bold">{t("confession.title")}</h1>
        {CONFESSION_CONTENT_IS_DRAFT && <Badge variant="outline">{t("confession.draft_badge")}</Badge>}
      </div>

      <Card className="border-primary/30 bg-primary/5 shadow-none">
        <CardContent className="flex gap-3 p-4">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className={cn("space-y-0.5", ethiopic)}>
            <p className="text-sm font-semibold">{t("confession.privacy_title")}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{t("confession.privacy_body")}</p>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/confession/prayers" className={tile}>
              <span className={icon}>
                <HandHeart className="h-6 w-6" />
              </span>
              <span className={cn("font-semibold", ethiopic)}>{t("confession.prayers")}</span>
              <span className={cn("text-xs text-muted-foreground", ethiopic)}>{t("confession.prayers_hint")}</span>
            </Link>
            {progressTile}
          </div>

          {inProgress && (
            <div className="flex items-center justify-between gap-3 px-1">
              <span className={cn("text-xs text-muted-foreground", ethiopic)}>
                {expiryText(t, daysLeft(session))}
              </span>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirmNew(true)}>
                <RotateCcw />
                {t("confession.start_over")}
              </Button>
            </div>
          )}

          {session?.status === "saved" && (
            <Link
              href="/confession/report"
              className="flex items-center gap-4 rounded-xl border border-primary/40 bg-card p-4 shadow-sm transition-colors hover:bg-secondary/40"
            >
              <span className={icon}>
                <ClipboardList className="h-6 w-6" />
              </span>
              <span className={cn("min-w-0 flex-1", ethiopic)}>
                <span className="block font-semibold">{t("confession.saved_title")}</span>
                <span className="block text-xs text-muted-foreground">{t("confession.saved_hint")}</span>
                <span className="block text-xs font-medium text-destructive">{expiryText(t, daysLeft(session))}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
        </>
      )}

      {CONFESSION_CONTENT_IS_DRAFT && (
        <p className={cn("rounded-lg border border-dashed p-3 text-xs leading-relaxed text-muted-foreground", ethiopic)}>
          {t("confession.draft_note")}
        </p>
      )}

      <AlertDialog open={confirmNew} onOpenChange={setConfirmNew}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className={cn(ethiopic)}>{t("confession.replace_title")}</AlertDialogTitle>
            <AlertDialogDescription className={cn(ethiopic)}>{t("confession.replace_body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("confession.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void startNew()}
            >
              {t("confession.replace_confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
