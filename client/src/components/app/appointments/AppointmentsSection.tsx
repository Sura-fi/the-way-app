"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, CalendarPlus, CloudOff } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";
import { Disclosure } from "@/components/app/Disclosure";
import { AppointmentCard } from "@/components/app/appointments/AppointmentCard";
import { BookingSheet } from "@/components/app/appointments/BookingSheet";
import { CancelAppointmentDialog } from "@/components/app/appointments/CancelAppointmentDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_UPCOMING, isUpcoming, useMyAppointments, type Appointment } from "@/lib/appointments";

/**
 * God child, on the Father tab: "Book a time", my upcoming booked appointments
 * (with Cancel), and everything else (past or cancelled, the last 30 days)
 * folded into "History". ?appt=<id> from a notification opens History if
 * needed and scrolls to that appointment.
 */
export function AppointmentsSection({ highlightId }: { highlightId: string | null }) {
  const { t } = useLocale();
  const { list, supported, offline, setList } = useMyAppointments();
  const [booking, setBooking] = useState(false);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const { upcoming, history } = useMemo(() => {
    const all = list ?? [];
    const isAhead = (a: Appointment) => a.status === "Booked" && isUpcoming(a);
    return {
      upcoming: all.filter(isAhead),
      history: all.filter((a) => !isAhead(a)).reverse(), // newest first
    };
  }, [list]);
  const bookedAhead = upcoming.length;

  // Scroll to the appointment a notification pointed at (opening History if it's there)
  useEffect(() => {
    if (!highlightId || list === null) return;
    if (history.some((a) => a.id === highlightId)) setHistoryOpen(true);
    const scroll = setTimeout(() => {
      document.getElementById(`appt-${highlightId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlighted(highlightId);
    }, 300);
    const clear = setTimeout(() => setHighlighted(null), 3300);
    return () => {
      clearTimeout(scroll);
      clearTimeout(clear);
    };
  }, [highlightId, list, history]);

  if (!supported) {
    return <ComingSoon icon={CalendarClock} title={t("father.appointments_title")} description={t("father.appointments_soon")} />;
  }

  const markCancelled = (id: string) =>
    setList(
      (l) =>
        l?.map((a) =>
          a.id === id ? { ...a, status: "Cancelled" as const, cancelledAt: new Date().toISOString(), cancelledByFather: false } : a
        ) ?? l
    );

  return (
    <section id="appointments" className="scroll-mt-20 space-y-3">
      <h2 className="flex items-center gap-2 font-bold">
        <CalendarClock className="h-5 w-5 text-primary" />
        {t("father.appointments_title")}
        {offline && <CloudOff className="h-4 w-4 text-muted-foreground" aria-label={t("appointments.offline_copy")} />}
      </h2>

      <Card>
        <CardContent className="space-y-3 p-5">
          <p className="text-sm leading-relaxed text-muted-foreground">{t("appointments.child_intro")}</p>
          <Button size="touch" className="w-full" disabled={bookedAhead >= MAX_UPCOMING} onClick={() => setBooking(true)}>
            <CalendarPlus />
            {t("appointments.book_button")}
          </Button>
          {bookedAhead >= MAX_UPCOMING && (
            <p className="text-center text-xs text-muted-foreground">
              {t("appointments.too_many").replace("{max}", String(MAX_UPCOMING))}
            </p>
          )}
        </CardContent>
      </Card>

      {list === null ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : (
        <>
          {upcoming.map((a) => (
            <AppointmentCard
              key={a.id}
              appointment={a}
              asPriest={false}
              highlighted={highlighted === a.id}
              onCancel={a.status === "Booked" ? () => setCancelling(a) : undefined}
            />
          ))}
          {history.length > 0 && (
            <Disclosure
              label={t("appointments.history").replace("{count}", String(history.length))}
              open={historyOpen}
              onOpenChange={setHistoryOpen}
            >
              {history.map((a) => (
                <AppointmentCard key={a.id} appointment={a} asPriest={false} highlighted={highlighted === a.id} />
              ))}
            </Disclosure>
          )}
        </>
      )}

      <BookingSheet
        open={booking}
        onOpenChange={setBooking}
        onBooked={(a) => setList((l) => [...(l ?? []).filter((x) => x.id !== a.id), a].sort((x, y) => x.startUtc.localeCompare(y.startUtc)))}
      />
      <CancelAppointmentDialog
        appointment={cancelling}
        asPriest={false}
        onOpenChange={(o) => !o && setCancelling(null)}
        onCancelled={markCancelled}
      />
    </section>
  );
}
