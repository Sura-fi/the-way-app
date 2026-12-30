"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarClock, CalendarPlus, CloudOff, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { ComingSoon } from "@/components/app/ComingSoon";
import { useConfirm } from "@/components/app/ConfirmDialog";
import { Disclosure } from "@/components/app/Disclosure";
import { DualCalendar, type DayMark } from "@/components/app/DualCalendar";
import { AddAvailabilitySheet } from "@/components/app/appointments/AddAvailabilitySheet";
import { AppointmentCard, ModeLine } from "@/components/app/appointments/AppointmentCard";
import { BookForSheet } from "@/components/app/appointments/BookForSheet";
import { CancelAppointmentDialog } from "@/components/app/appointments/CancelAppointmentDialog";
import { EthiopianTimeNote } from "@/components/app/appointments/TimeField";
import {
  AlertDialog,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api";
import {
  formatDay,
  formatOtherDay,
  formatTimeRange,
  isUpcoming,
  localYmdOf,
  useSchedule,
  type Appointment,
  type Schedule,
  type ScheduleSlot,
} from "@/lib/appointments";
import { todayYmd, toLocalYmd } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** One line of the agenda: an open time, or an appointment (on a slot or at a free time). */
type Entry = { kind: "open"; slot: ScheduleSlot; startUtc: string } | { kind: "appt"; appt: Appointment; startUtc: string };
type OpenEntry = Extract<Entry, { kind: "open" }>;
type ApptEntry = Extract<Entry, { kind: "appt" }>;

/** Open times on a day up to this many show as rows; more fold into one "N open times" row. */
const OPEN_ROWS_MAX = 2;

/**
 * Everything in the schedule in time order. A booked slot shows as its
 * appointment; a cancelled appointment stays, greyed, so Father sees who
 * cancelled (its slot shows as open again next to it).
 */
function toEntries(schedule: Schedule): Entry[] {
  const entries: Entry[] = [
    ...schedule.slots.filter((s) => !s.booking).map((slot) => ({ kind: "open" as const, slot, startUtc: slot.startUtc })),
    ...schedule.appointments.map((appt) => ({ kind: "appt" as const, appt, startUtc: appt.startUtc })),
  ];
  return entries.sort((a, b) => a.startUtc.localeCompare(b.startUtc));
}

function groupEntries(entries: Entry[]): [string, Entry[]][] {
  const map = new Map<string, Entry[]>();
  for (const e of entries) {
    const day = localYmdOf(e.startUtc);
    map.set(day, [...(map.get(day) ?? []), e]);
  }
  return Array.from(map.entries());
}

const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return toLocalYmd(new Date(y, m - 1, d + n));
};

// useSearchParams needs a Suspense boundary for the production build (Next 14)
export default function SchedulePage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 max-w-3xl rounded-xl" />}>
      <ScheduleContent />
    </Suspense>
  );
}

/**
 * Father's schedule: open times he set and who booked them, as an agenda
 * (next 60 days) or a month calendar. From here he opens new times, books
 * for a god child, cancels, and removes open times. Updates live.
 * Each day shows its bookings; its open times fold into one row (with
 * "Remove all"), and cancelled appointments into another.
 */
function ScheduleContent() {
  const { t, locale } = useLocale();
  const { confirm, confirmDialog } = useConfirm();
  // ?appt=<id> comes from a "booked / cancelled" notification
  const focusId = useSearchParams().get("appt");
  const today = todayYmd();
  const [tab, setTab] = useState<"agenda" | "calendar">("agenda");
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>(today);

  // One request for what's on screen: the agenda's 60 days, or the month shown
  const [from, to] = useMemo(() => {
    if (tab === "agenda") return [today, addDays(today, 61)];
    const first = toLocalYmd(new Date(month.getFullYear(), month.getMonth(), 1));
    const next = toLocalYmd(new Date(month.getFullYear(), month.getMonth() + 1, 1));
    return [first, next];
  }, [tab, month, today]);
  const { schedule, supported, offline, reload } = useSchedule(from, to, tab === "agenda" ? "agenda" : undefined);

  const [adding, setAdding] = useState(false);
  const [bookFor, setBookFor] = useState<{ open: boolean; slot: ScheduleSlot | null }>({ open: false, slot: null });
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [removing, setRemoving] = useState<ScheduleSlot | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  // Folded rows the user (or a notification) opened: "<day>:open", "<day>:cancelled"
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const setGroup = (key: string, open: boolean) =>
    setOpenGroups((groups) => {
      const next = new Set(groups);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  const focusOpened = useRef<string | null>(null);

  // Scroll to the appointment a notification pointed at (opening "N cancelled" once if it's there)
  useEffect(() => {
    if (!focusId || !schedule) return;
    const focused = schedule.appointments.find((a) => a.id === focusId);
    if (focused && focused.status !== "Booked" && focusOpened.current !== focusId) {
      focusOpened.current = focusId;
      setOpenGroups((groups) => new Set(groups).add(`${localYmdOf(focused.startUtc)}:cancelled`));
    }
    const scroll = setTimeout(() => {
      document.getElementById(`appt-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlighted(focusId);
    }, 300);
    const clear = setTimeout(() => setHighlighted(null), 3300);
    return () => {
      clearTimeout(scroll);
      clearTimeout(clear);
    };
  }, [focusId, schedule]);

  const entries = useMemo(() => (schedule ? toEntries(schedule) : null), [schedule]);

  if (!supported) {
    return (
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold">{t("priest.nav_schedule")}</h1>
        <ComingSoon icon={CalendarClock} title={t("priest.nav_schedule")} description={t("priest.schedule_soon")} />
      </div>
    );
  }

  const removeAllOpen = async (day: string, slots: ScheduleSlot[]) => {
    const ids = slots.filter(isUpcoming).map((s) => s.id);
    if (ids.length === 0) return;
    const ok = await confirm({
      title: t("appointments.remove_all_title"),
      description: t("appointments.remove_all_desc")
        .replace("{count}", String(ids.length))
        .replace("{day}", formatDay(day, locale)),
      confirmLabel: t("appointments.remove_all"),
      destructive: true,
    });
    if (!ok) return;
    try {
      const r = await apiFetch<{ removed: number }>("/api/schedule/slots/remove", {
        method: "POST",
        body: JSON.stringify({ ids }),
      });
      toast.success(t("appointments.removed_count").replace("{count}", String(r?.removed ?? ids.length)));
      void reload();
    } catch {
      toast.error(t("appointments.remove_failed"));
    }
  };

  const renderEntry = (e: Entry) =>
    e.kind === "open" ? (
      <OpenSlotRow
        key={`slot-${e.slot.id}`}
        slot={e.slot}
        onBookFor={() => setBookFor({ open: true, slot: e.slot })}
        onRemove={() => setRemoving(e.slot)}
      />
    ) : (
      <AppointmentCard
        key={`appt-${e.appt.id}`}
        appointment={e.appt}
        asPriest
        showDay={false}
        highlighted={highlighted === e.appt.id}
        onCancel={e.appt.status === "Booked" ? () => setCancelling(e.appt) : undefined}
      />
    );

  /** One day: bookings, then its open times (folded when many), then "N cancelled" (folded). */
  const renderDay = (day: string, list: Entry[]) => {
    const booked = list.filter((e): e is ApptEntry => e.kind === "appt" && e.appt.status === "Booked");
    const cancelled = list.filter((e): e is ApptEntry => e.kind === "appt" && e.appt.status !== "Booked");
    const open = list.filter((e): e is OpenEntry => e.kind === "open");
    const openKey = `${day}:open`;
    const cancelledKey = `${day}:cancelled`;
    return (
      <>
        {booked.map(renderEntry)}
        {open.length > 0 &&
          (open.length <= OPEN_ROWS_MAX ? (
            open.map(renderEntry)
          ) : (
            <Disclosure
              open={openGroups.has(openKey)}
              onOpenChange={(o) => setGroup(openKey, o)}
              triggerClassName="border border-dashed px-4 py-3 text-foreground"
              label={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold tabular-nums">
                    {formatTimeRange(open[0].slot.startUtc, open[open.length - 1].slot.endUtc, locale)}
                  </span>
                  <Badge variant="success">{t("appointments.open_group").replace("{count}", String(open.length))}</Badge>
                </span>
              }
            >
              {open.map(renderEntry)}
              {open.some((e) => isUpcoming(e.slot)) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={() => void removeAllOpen(day, open.map((e) => e.slot))}
                >
                  <Trash2 />
                  {t("appointments.remove_all")}
                </Button>
              )}
            </Disclosure>
          ))}
        {cancelled.length > 0 && (
          <Disclosure
            open={openGroups.has(cancelledKey)}
            onOpenChange={(o) => setGroup(cancelledKey, o)}
            label={t("appointments.cancelled_group").replace("{count}", String(cancelled.length))}
          >
            {cancelled.map(renderEntry)}
          </Disclosure>
        )}
      </>
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <CalendarClock className="h-6 w-6 text-primary" />
          {t("priest.nav_schedule")}
          {offline && <CloudOff className="h-4 w-4 text-muted-foreground" aria-label={t("appointments.offline_copy")} />}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setBookFor({ open: true, slot: null })}>
            <UserPlus />
            {t("appointments.book_for_title")}
          </Button>
          <Button onClick={() => setAdding(true)}>
            <CalendarPlus />
            {t("appointments.add_title")}
          </Button>
        </div>
      </div>

      <EthiopianTimeNote />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "agenda" | "calendar")}>
        <TabsList>
          <TabsTrigger value="agenda">{t("appointments.agenda")}</TabsTrigger>
          <TabsTrigger value="calendar">{t("appointments.calendar")}</TabsTrigger>
        </TabsList>

        {/* ── Agenda: the next 60 days, by day ── */}
        <TabsContent value="agenda" className="mt-4 space-y-5">
          {entries === null ? (
            <>
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </>
          ) : entries.length === 0 ? (
            <Card className="shadow-none">
              <CardContent className="space-y-3 p-6 text-center text-sm text-muted-foreground">
                <p>{t("appointments.agenda_empty")}</p>
                <Button onClick={() => setAdding(true)}>
                  <CalendarPlus />
                  {t("appointments.add_title")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            groupEntries(entries).map(([day, list]) => (
              <section key={day} className="space-y-2">
                <DayHeading ymd={day} />
                {renderDay(day, list)}
              </section>
            ))
          )}
        </TabsContent>

        {/* ── Calendar: a month, then the chosen day ── */}
        <TabsContent value="calendar" className="mt-4 space-y-4">
          <Card>
            <CardContent className="p-3 sm:p-4">
              <DualCalendar
                month={month}
                onMonthChange={setMonth}
                selected={selectedDay}
                onSelect={setSelectedDay}
                marks={marksOf(schedule)}
              />
              <div className="mt-3 flex items-center justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  {t("appointments.legend_booked")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  {t("appointments.legend_open")}
                </span>
              </div>
            </CardContent>
          </Card>
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <DayHeading ymd={selectedDay} />
              {selectedDay >= today && (
                <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
                  <CalendarPlus />
                  {t("appointments.add_short")}
                </Button>
              )}
            </div>
            {entries === null ? (
              <Skeleton className="h-20 rounded-xl" />
            ) : (
              (() => {
                const list = entries.filter((e) => localYmdOf(e.startUtc) === selectedDay);
                return list.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">{t("appointments.day_empty")}</p>
                ) : (
                  renderDay(selectedDay, list)
                );
              })()
            )}
          </section>
        </TabsContent>
      </Tabs>

      <AddAvailabilitySheet
        open={adding}
        onOpenChange={setAdding}
        onAdded={() => void reload()}
        initialDate={tab === "calendar" ? selectedDay : null}
      />
      <BookForSheet
        open={bookFor.open}
        onOpenChange={(open) => setBookFor((b) => ({ ...b, open }))}
        initialSlot={bookFor.slot}
        onBooked={() => void reload()}
      />
      <CancelAppointmentDialog
        appointment={cancelling}
        asPriest
        onOpenChange={(o) => !o && setCancelling(null)}
        onCancelled={() => void reload()}
      />
      <RemoveSlotDialog slot={removing} onOpenChange={(o) => !o && setRemoving(null)} onRemoved={() => void reload()} />
      {confirmDialog}
    </div>
  );
}

/** Dots on the calendar: a booking (Father's colour) and/or a time still open (green). */
function marksOf(schedule: Schedule | null): Record<string, DayMark> {
  const marks: Record<string, DayMark> = {};
  if (!schedule) return marks;
  for (const s of schedule.slots) {
    if (!s.booking && isUpcoming(s)) (marks[localYmdOf(s.startUtc)] ??= {}).open = true;
  }
  for (const a of schedule.appointments) {
    if (a.status === "Booked") (marks[localYmdOf(a.startUtc)] ??= {}).booked = true;
  }
  return marks;
}

function DayHeading({ ymd }: { ymd: string }) {
  const { t, locale } = useLocale();
  return (
    <h2 className={cn("text-sm font-bold", locale === "am" && "font-ethiopic")}>
      {ymd === todayYmd() && <span className="mr-1.5 text-primary">{t("appointments.today")} ·</span>}
      {formatDay(ymd, locale)} <span className="font-normal text-muted-foreground">· {formatOtherDay(ymd, locale)}</span>
    </h2>
  );
}

/** An open time nobody has booked: Book for… or Remove. */
function OpenSlotRow({ slot, onBookFor, onRemove }: { slot: ScheduleSlot; onBookFor: () => void; onRemove: () => void }) {
  const { t, locale } = useLocale();
  const past = !isUpcoming(slot);
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-dashed px-4 py-3", past && "opacity-60")}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold tabular-nums">{formatTimeRange(slot.startUtc, slot.endUtc, locale)}</span>
          <Badge variant="success">{t("appointments.open")}</Badge>
        </div>
        <ModeLine mode={slot.mode} location={slot.location} />
      </div>
      {!past && (
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" className="rounded-full" onClick={onBookFor}>
            <UserPlus />
            <span className="hidden sm:inline">{t("appointments.book_for_short")}</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={onRemove} aria-label={t("appointments.remove")}>
            <Trash2 className="text-muted-foreground" />
          </Button>
        </div>
      )}
    </div>
  );
}

function RemoveSlotDialog({
  slot,
  onOpenChange,
  onRemoved,
}: {
  slot: ScheduleSlot | null;
  onOpenChange: (open: boolean) => void;
  onRemoved: () => void;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!slot) return;
    setBusy(true);
    try {
      await apiFetch(`/api/schedule/slots/${slot.id}`, { method: "DELETE" });
      toast.success(t("appointments.removed"));
      onRemoved();
      onOpenChange(false);
    } catch {
      toast.error(t("appointments.remove_failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={slot !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent className={locale === "am" ? "font-ethiopic" : undefined}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("appointments.remove_title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {slot && `${formatDay(localYmdOf(slot.startUtc), locale)} · ${formatTimeRange(slot.startUtc, slot.endUtc, locale)}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("appointments.keep")}</AlertDialogCancel>
          <Button variant="destructive" disabled={busy || !isOnline} onClick={() => void remove()}>
            <Trash2 />
            {t("appointments.remove")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
