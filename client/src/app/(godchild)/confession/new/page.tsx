"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/providers/LocaleProvider";
import { BackHeader } from "@/components/app/confession/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { LifeState } from "@/data/confession/types";
import { useConfession } from "@/hooks/useConfession";
import { LIFE_STATES, hasQuestions } from "@/lib/confession";
import { cn } from "@/lib/utils";

/** Step 1: the state of life decides which questions are asked. */
export default function ConfessionNewPage() {
  const { t, locale } = useLocale();
  const ethiopic = locale === "am" && "font-ethiopic";
  const router = useRouter();
  const { session, loading, start } = useConfession();
  const [choice, setChoice] = useState<LifeState | "">("");
  const [starting, setStarting] = useState(false);

  // Only one session at a time: an existing one is continued from the home screen
  useEffect(() => {
    if (!loading && session && !starting) router.replace("/confession");
  }, [loading, session, starting, router]);

  const begin = async () => {
    if (!choice) return;
    setStarting(true);
    await start(choice);
    router.push("/confession/questions");
  };

  return (
    <div className="space-y-5 pb-4">
      <BackHeader href="/confession" title={t("confession.state_title")} backLabel={t("confession.back")} />
      <p className={cn("text-sm text-muted-foreground", ethiopic)}>{t("confession.state_hint")}</p>

      <RadioGroup
        value={choice}
        onValueChange={(value) => setChoice(value as LifeState)}
        className="gap-3"
        aria-label={t("confession.state_title")}
      >
        {LIFE_STATES.map((state) => {
          // The client's questions for this state of life haven't arrived yet
          const ready = hasQuestions(state);
          return (
            <label
              key={state}
              htmlFor={`state-${state}`}
              className={cn(
                "flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors",
                !ready && "cursor-not-allowed opacity-60 shadow-none",
                ready && "cursor-pointer",
                ready && (choice === state ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-secondary/40")
              )}
            >
              <RadioGroupItem id={`state-${state}`} value={state} disabled={!ready} className="h-5 w-5" />
              <span className={cn("min-w-0 flex-1 space-y-0.5", ethiopic)}>
                <span className="block font-semibold">{t(`confession.state_${state}`)}</span>
                <span className="block text-xs text-muted-foreground">
                  {ready ? t(`confession.state_${state}_hint`) : t("confession.coming_soon_hint")}
                </span>
              </span>
              {!ready && (
                <Badge variant="secondary" className={cn("shrink-0", ethiopic)}>
                  {t("confession.coming_soon")}
                </Badge>
              )}
            </label>
          );
        })}
      </RadioGroup>

      <Button size="touch" className="w-full" disabled={!choice || starting} onClick={() => void begin()}>
        {t("confession.next")}
      </Button>
    </div>
  );
}
