"use client";

import Link from "next/link";
import { Church, Phone, Video, X, type LucideIcon } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatDay,
  formatOtherDay,
  formatTimeRange,
  isUpcoming,
  localYmdOf,
  type Appointment,
  type AppointmentMode,
} from "@/lib/appointments";
import { cn } from "@/lib/utils";

export const MODE_ICONS: Record<AppointmentMode, LucideIcon> = {
  InPerson: Church,
  Phone: Phone,
  Online: Video,
};

/** "⛪ In person · St. Mary church" */
export function ModeLine({ mode, location, className }: { mode: AppointmentMode; location: string | null; className?: string }) {
  const { t } = useLocale();
  const Icon = MODE_ICONS[mode];
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground", className)}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">
        {t(`appointments.mode_${mode}`)}
        {location ? ` · ${location}` : ""}
      </span>
    </span>
  );
}

/**
 * One appointment. A god child sees Father's side of it (and a link to the
 * confession planner); Father sees the god child's name. Cancelled ones stay
 * visible, greyed, with who cancelled and why.
 */
export function AppointmentCard({
  appointment: a,
  asPriest,
  highlighted,
  onCancel,
  showDay = true,
}: {
  appointment: Appointment;
  asPriest: boolean;
  highlighted?: boolean;
  onCancel?: () => void;
  showDay?: boolean;
}) {
  const { t, locale } = useLocale();
  const cancelled = a.status === "Cancelled";
  const upcoming = isUpcoming(a);
  const ymd = localYmdOf(a.startUtc);

  const cancelledBy = a.cancelledByFather
    ? asPriest
      ? t("appointments.cancelled_by_you")
      : t("appointments.cancelled_by_father")
    : asPriest
      ? t("appointments.cancelled_by_child").replace("{name}", a.godChildName)
      : t("appointments.cancelled_by_you");

  return (
    <Card
      id={`appt-${a.id}`}
      className={cn(
        "border-l-4 transition-shadow duration-500",
        cancelled ? "border-l-muted bg-muted/40 shadow-none" : "border-l-primary",
        highlighted && "shadow-lg ring-2 ring-ring"
      )}
    >
      <CardContent className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {asPriest && <p className="break-words font-bold leading-snug">{a.godChildName}</p>}
            {showDay && (
              <p className={cn("font-semibold", asPriest && "text-sm", locale === "am" && "font-ethiopic")}>
                {formatDay(ymd, locale)}{" "}
                <span className="text-xs font-normal text-muted-foreground">· {formatOtherDay(ymd, locale)}</span>
              </p>
            )}
            <p className={cn("tabular-nums", cancelled && "line-through decoration-muted-foreground/60")}>
              {formatTimeRange(a.startUtc, a.endUtc, locale)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {cancelled ? (
              <Badge variant="outline">{t("appointments.cancelled")}</Badge>
            ) : (
              <Badge variant="secondary">{t(`appointments.purpose_${a.purpose}`)}</Badge>
            )}
            {a.bookedByFather && !asPriest && !cancelled && (
              <span className="text-[11px] text-muted-foreground">{t("appointments.booked_by_father")}</span>
            )}
          </div>
        </div>

        <ModeLine mode={a.mode} location={a.location} />

        {a.note && <p className="whitespace-pre-wrap rounded-md bg-secondary/60 px-3 py-2 text-sm">{a.note}</p>}

        {cancelled ? (
          <p className="text-sm text-muted-foreground">
            {cancelledBy}
            {a.cancelReason ? `: ${a.cancelReason}` : ""}
          </p>
        ) : (
          upcoming &&
          (onCancel || (!asPriest && a.purpose === "Confession")) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {!asPriest && a.purpose === "Confession" ? (
                <Button asChild variant="link" className="h-auto px-0">
                  <Link href="/confession">{t("appointments.prepare_confession")}</Link>
                </Button>
              ) : (
                <span />
              )}
              {onCancel && (
                <Button variant="outline" size="sm" className="rounded-full" onClick={onCancel}>
                  <X />
                  {t("appointments.cancel")}
                </Button>
              )}
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}
