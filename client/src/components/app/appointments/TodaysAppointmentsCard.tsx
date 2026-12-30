"use client";

import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ModeLine } from "@/components/app/appointments/AppointmentCard";
import { EthiopianTimeNote } from "@/components/app/appointments/TimeField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTimeRange, isUpcoming, useSchedule } from "@/lib/appointments";
import { todayYmd, toLocalYmd } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Father's dashboard: who is coming today, in time order (live). */
export function TodaysAppointmentsCard() {
  const { t, locale } = useLocale();
  const today = todayYmd();
  const tomorrow = toLocalYmd(new Date(new Date().setDate(new Date().getDate() + 1)));
  const { schedule, supported } = useSchedule(today, tomorrow);

  // An older API without appointments: no card at all
  if (!supported) return null;

  const booked = schedule?.appointments.filter((a) => a.status === "Booked") ?? [];
  const openLeft = schedule?.slots.filter((s) => !s.booking && isUpcoming(s)).length ?? 0;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1 space-y-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarClock className="h-5 w-5 text-primary" />
          {t("appointments.today_title")}
          {booked.length > 0 && (
            <Badge variant="secondary" className="rounded-full">
              {booked.length}
            </Badge>
          )}
        </CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link href="/schedule">
            {t("priest.nav_schedule")}
            <ChevronRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {schedule === null ? (
          <Skeleton className="h-12 rounded-lg" />
        ) : booked.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("appointments.today_empty")}</p>
        ) : (
          booked.map((a) => (
            <Link
              key={a.id}
              href={`/schedule?appt=${a.id}`}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-secondary",
                !isUpcoming(a) && "opacity-60"
              )}
            >
              <div className="min-w-0">
                <p className="break-words font-medium leading-snug">{a.godChildName}</p>
                <ModeLine mode={a.mode} location={a.location} />
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums">{formatTimeRange(a.startUtc, a.endUtc, locale)}</p>
                <p className="text-xs text-muted-foreground">{t(`appointments.purpose_${a.purpose}`)}</p>
              </div>
            </Link>
          ))
        )}
        {booked.length > 0 && <EthiopianTimeNote />}
        {schedule !== null && openLeft > 0 && (
          <p className="text-xs text-muted-foreground">{t("appointments.open_left_today").replace("{count}", String(openLeft))}</p>
        )}
      </CardContent>
    </Card>
  );
}
