"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import QuoteCallout from "@/components/app/QuoteCallout";
import ActivityCard from "@/components/app/ActivityCard";
import ActivityCalendar from "@/components/app/ActivityCalendar";
import { ThisWeekCard } from "@/components/app/ThisWeekCard";
import { StreakChips } from "@/components/app/StreakChips";
import { useChecklist, ToggleKey } from "@/hooks/useChecklist";
import { ACTIVITIES as ACTIVITY_DEFINITIONS } from "@/lib/activities";
import { todayYmd } from "@/lib/dates";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEthiopian, toEthiopian } from "@/lib/ethiopianCalendar";
import { cn } from "@/lib/utils";
import en from "@/locales/en.json";
import am from "@/locales/am.json";
import {
  Flame,
  BookOpen,
  BookMarked,
  HandHeart,
  ShieldCheck,
} from "lucide-react";

interface SubOption {
  key: string;
  label: string;
}

// The activity list lives in lib/activities.ts; icons are a UI concern, added here.
const ACTIVITY_ICONS: Record<ToggleKey, React.ReactNode> = {
  prayer: <Flame className="w-7 h-7" />,
  bibleReading: <BookOpen className="w-7 h-7" />,
  spiritualBooks: <BookMarked className="w-7 h-7" />,
  goodDeeds: <HandHeart className="w-7 h-7" />,
  avoidingEvil: <ShieldCheck className="w-7 h-7" />,
};

const ACTIVITIES = ACTIVITY_DEFINITIONS.map((activity) => ({
  ...activity,
  icon: ACTIVITY_ICONS[activity.key],
}));

const LOCALE_DATA: Record<string, typeof en> = { en, am };

function getSubOptions(locale: string, choiceKey: string): SubOption[] {
  const data = LOCALE_DATA[locale] || en;
  const choices = (data.today as Record<string, unknown>)[choiceKey];
  if (!choices || typeof choices !== "object") return [];
  return Object.entries(choices as Record<string, string>).map(([key, label]) => ({
    key,
    label,
  }));
}

function CheckMark() {
  return (
    <svg className="w-4 h-4 text-success-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function TodayPage() {
  const { t, locale } = useLocale();
  const { checklist, setSelections, setSelectionsDebounced, isLoading, isSaving } = useChecklist();
  const { isOnline } = useOnline();

  const initialStep = useMemo(() => {
    const idx = ACTIVITIES.findIndex((a) => checklist[a.key].length === 0);
    return idx >= 0 ? idx : 0;
  }, [checklist]);

  const [currentStep, setCurrentStep] = useState(initialStep);
  const [allDone, setAllDone] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const completedCount = ACTIVITIES.filter((a) => checklist[a.key].length > 0).length;

  // The "all completed" date: Ethiopian calendar in Amharic, Gregorian in English
  const now = new Date();
  const todayLabel =
    locale === "am"
      ? `${now.toLocaleDateString("am-ET", { weekday: "long" })}፣ ${formatEthiopian(toEthiopian(now), "am")}`
      : now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  const handleConfirm = () => {
    setRefreshKey((k) => k + 1);
    if (currentStep < ACTIVITIES.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      setAllDone(true);
    }
  };

  const handleSkip = (key: ToggleKey) => {
    setSelections(key, []);
    setRefreshKey((k) => k + 1);
    handleConfirm();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
    );
  }

  if (allDone) {
    return (
      <div className="space-y-6">
        <QuoteCallout />
        <StreakChips tickedToday />
        {/* A short "well done" pop when the last activity is confirmed */}
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <Card>
            <CardContent className="space-y-4 px-5 py-12 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
                <Flame className="h-8 w-8 text-success" />
              </div>
              <h2 className="font-ethiopic text-2xl font-bold">
                {t("today.all_completed")}
              </h2>
              <p className={cn("text-sm text-muted-foreground", locale === "am" && "font-ethiopic")}>
                ✝ {todayLabel}
              </p>
            </CardContent>
          </Card>
        </motion.div>
        <div className="space-y-2">
          {ACTIVITIES.map((activity) => {
            const selections = checklist[activity.key];
            const done = selections.length > 0;
            return (
              <div
                key={activity.key}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3",
                  done ? "border-success/20 bg-success/5" : "border-border/20 bg-accent/5"
                )}
              >
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                    done ? "bg-success shadow-[0_0_6px_hsl(var(--success)_/_0.35)]" : "bg-accent/20"
                  )}
                >
                  {done ? (
                    <CheckMark />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-accent/40" />
                  )}
                </div>
                <span
                  className={cn(
                    "font-ethiopic text-sm font-medium",
                    done ? "text-success" : "text-muted-foreground"
                  )}
                >
                  {t(activity.labelKey)}
                </span>
                <span
                  className={cn(
                    "ml-auto text-xs",
                    done ? "text-success/70" : "italic text-muted-foreground/70"
                  )}
                >
                  {done
                    ? t("today.selected_count").replace("{count}", String(selections.length))
                    : t("today.not_done")}
                </span>
              </div>
            );
          })}
        </div>

        {/* This week's graph + summary, right when the day is finished */}
        <ThisWeekCard todayLog={{ ...checklist, logDate: todayYmd() }} />

        <ActivityCalendar refreshKey={refreshKey} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <QuoteCallout />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-ethiopic text-xl font-bold">
            {t("today.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {completedCount} / {ACTIVITIES.length} {t("today.progress")}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className={cn("h-2 w-2 rounded-full", isOnline ? "bg-success" : "bg-primary")} />
          {isOnline ? t("nav.online") : t("nav.offline")}
          {isSaving && (
            <span className="animate-pulse text-primary">{t("today.saving")}</span>
          )}
        </div>
      </div>

      <StreakChips tickedToday={completedCount > 0} />

      <div className="h-1.5 overflow-hidden rounded-full bg-accent/20">
        <motion.div
          className="h-full rounded-full bg-success"
          initial={{ width: 0 }}
          animate={{ width: `${(completedCount / ACTIVITIES.length) * 100}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>

      <div className="space-y-3">
        {ACTIVITIES.map((activity, index) => {
          const isActive = index === currentStep;
          const isCompleted = index < currentStep;
          const selections = checklist[activity.key];
          const options = getSubOptions(locale, activity.choiceKey);

          return (
            <ActivityCard
              key={activity.key}
              label={t(activity.labelKey)}
              icon={activity.icon}
              selections={selections}
              options={options}
              onChange={(next) => setSelections(activity.key, next)}
              onChangeText={(next) => setSelectionsDebounced(activity.key, next)}
              onConfirm={handleConfirm}
              onSkip={() => handleSkip(activity.key)}
              isActive={isActive}
              isCompleted={isCompleted}
              stepNumber={index + 1}
              totalSteps={ACTIVITIES.length}
              confirmLabel={t("today.confirm")}
              skipLabel={t("today.skip")}
              otherPlaceholder={t("today.other_placeholder")}
              notDoneLabel={t("today.not_done")}
            />
          );
        })}
      </div>

      <ActivityCalendar refreshKey={refreshKey} />
    </div>
  );
}
