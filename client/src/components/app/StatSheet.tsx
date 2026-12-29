"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import ActivityCalendar from "@/components/app/ActivityCalendar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type StatKey = "last_90" | "this_month" | "streak";

/**
 * What a number on the Me page means: the number, one plain sentence, and the
 * calendar with the days it counted.
 */
export function StatSheet({
  stat,
  value,
  since,
  onClose,
}: {
  stat: StatKey | null; // null = closed
  value: number;
  since: string; // first day that can count ("YYYY-MM-DD"): 90 days, today included
  onClose: () => void;
}) {
  const { t, locale } = useLocale();

  return (
    <Sheet open={stat !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className={cn("mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl", locale === "am" && "font-ethiopic")}
      >
        {stat && (
          <div className="space-y-4">
            <SheetHeader className="space-y-1 pr-6 text-left">
              <SheetTitle className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-primary">{value}</span>
                {t(`profile.${stat}`)}
              </SheetTitle>
              <SheetDescription className="leading-relaxed">{t(`profile.${stat}_about`)}</SheetDescription>
            </SheetHeader>
            <ActivityCalendar refreshKey={0} since={since} />
            <p className="text-sm leading-relaxed text-muted-foreground">{t("profile.day_counts")}</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
