"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { DualCalendar, type DayMark } from "@/components/app/DualCalendar";
import { ModeLine } from "@/components/app/appointments/AppointmentCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import {
  MAX_UPCOMING,
  NOTE_MAX,
  PURPOSES,
  formatDay,
  formatTimeRange,
  localYmdOf,
  useOpenSlots,
  type Appointment,
  type AppointmentPurpose,
  type OpenSlot,
} from "@/lib/appointments";
import { cn } from "@/lib/utils";

/**
 * God child: book one of Father's open times, in a sheet from the bottom.
 * Step 1: a day on the calendar (days with open times have a dot), then a time.
 * Step 2: what it's for, an optional note, Book.
 * Times are shown in the phone's own zone; the server stores UTC.
 */
export function BookingSheet({
  open,
  onOpenChange,
  onBooked,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBooked: (appointment: Appointment) => void;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const { slots, failed, reload } = useOpenSlots(open);
  const [month, setMonth] = useState(() => new Date());
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<OpenSlot | null>(null);
  const [purpose, setPurpose] = useState<AppointmentPurpose>("Confession");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Open times by local day
  const byDay = useMemo(() => {
    const map: Record<string, OpenSlot[]> = {};
    for (const s of slots ?? []) (map[localYmdOf(s.startUtc)] ??= []).push(s);
    return map;
  }, [slots]);
  const marks = useMemo(() => {
    const m: Record<string, DayMark> = {};
    for (const key of Object.keys(byDay)) m[key] = { open: true };
    return m;
  }, [byDay]);
  const firstDay = useMemo(() => Object.keys(byDay).sort()[0] ?? null, [byDay]);

  // Each time it opens: start over, on the first day that has a free time
  useEffect(() => {
    if (open) {
      setSlot(null);
      setNote("");
      setPurpose("Confession");
      setDay(null);
    }
  }, [open]);
  useEffect(() => {
    if (open && day === null && firstDay) {
      setDay(firstDay);
      const [y, m] = firstDay.split("-").map(Number);
      setMonth(new Date(y, m - 1, 1));
    }
  }, [open, day, firstDay]);

  // A time someone else just took disappears from the list (live)
  useEffect(() => {
    if (slot && slots && !slots.some((s) => s.id === slot.id)) {
      setSlot(null);
      toast.info(t("appointments.just_taken"));
    }
  }, [slots, slot, t]);

  const daySlots = day ? byDay[day] ?? [] : [];

  const book = async () => {
    if (!slot) return;
    setBusy(true);
    try {
      const appointment = await apiFetch<Appointment>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({ slotId: slot.id, purpose, note: note.trim() || null }),
      });
      onBooked(appointment);
      onOpenChange(false);
      toast.success(t("appointments.booked_toast"));
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 409 || status === 404) {
        toast.error(t("appointments.just_taken"));
        setSlot(null);
        void reload();
      } else if (status === 429) {
        toast.error(t("appointments.too_many").replace("{max}", String(MAX_UPCOMING)));
      } else if (status === 400) {
        toast.error(t("appointments.started"));
        setSlot(null);
        void reload();
      } else {
        toast.error(t("appointments.book_failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn("mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl", locale === "am" && "font-ethiopic")}
      >
        <SheetHeader className="text-left">
          <SheetTitle>{t("appointments.book_title")}</SheetTitle>
          <SheetDescription>{slot ? t("appointments.step_details") : t("appointments.step_time")}</SheetDescription>
        </SheetHeader>

        {slots === null ? (
          <div className="mt-4 space-y-3">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-11 rounded-lg" />
          </div>
        ) : failed && slots.length === 0 ? (
          <p className="mt-4 rounded-lg bg-muted p-4 text-sm">{isOnline ? t("common.load_failed") : t("appointments.offline")}</p>
        ) : slots.length === 0 ? (
          <p className="mt-4 rounded-lg bg-muted p-4 text-sm leading-relaxed">{t("appointments.no_open_times")}</p>
        ) : !slot ? (
          // ── Step 1: day, then time ──
          <div className="mt-4 space-y-4">
            <DualCalendar
              month={month}
              onMonthChange={setMonth}
              minMonth={new Date()}
              selected={day}
              onSelect={setDay}
              marks={marks}
              isDisabled={(ymd) => !byDay[ymd]}
            />
            {day && (
              <div className="space-y-2">
                <p className="text-sm font-semibold">{formatDay(day, locale)}</p>
                {daySlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("appointments.no_times_day")}</p>
                ) : (
                  <div className="grid gap-2">
                    {daySlots.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlot(s)}
                        className="flex min-h-[52px] flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="font-semibold tabular-nums">{formatTimeRange(s.startUtc, s.endUtc, locale)}</span>
                        <ModeLine mode={s.mode} location={s.location} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          // ── Step 2: what for, note, Book ──
          <div className="mt-4 space-y-4">
            <div className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2">
              <div className="min-w-0">
                <p className="font-semibold">{formatDay(localYmdOf(slot.startUtc), locale)}</p>
                <p className="tabular-nums">{formatTimeRange(slot.startUtc, slot.endUtc, locale)}</p>
                <ModeLine mode={slot.mode} location={slot.location} />
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSlot(null)}>
                <ChevronLeft />
                {t("appointments.change")}
              </Button>
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">{t("appointments.purpose")}</legend>
              <RadioGroup value={purpose} onValueChange={(v) => setPurpose(v as AppointmentPurpose)} className="gap-1">
                {PURPOSES.map((p) => (
                  <Label
                    key={p}
                    htmlFor={`purpose-${p}`}
                    className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3 font-normal has-[[data-state=checked]]:border-primary"
                  >
                    <RadioGroupItem id={`purpose-${p}`} value={p} />
                    {t(`appointments.purpose_${p}`)}
                  </Label>
                ))}
              </RadioGroup>
              {purpose === "Confession" && (
                <p className="text-sm text-muted-foreground">
                  {t("appointments.confession_hint")}{" "}
                  <Link href="/confession" className="font-medium text-primary underline-offset-4 hover:underline">
                    {t("appointments.open_planner")}
                  </Link>
                </p>
              )}
            </fieldset>

            <div className="space-y-1.5">
              <Label htmlFor="appt-note">{t("appointments.note_optional")}</Label>
              <Textarea
                id="appt-note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
                maxLength={NOTE_MAX}
                rows={2}
                placeholder={t("appointments.note_placeholder")}
              />
              <p className="text-right text-xs tabular-nums text-muted-foreground">
                {note.length}/{NOTE_MAX}
              </p>
            </div>

            {!isOnline && <p className="text-sm text-destructive">{t("appointments.offline")}</p>}
            <Button size="touch" className="w-full" disabled={busy || !isOnline} onClick={() => void book()}>
              <CalendarCheck />
              {t("appointments.book_confirm")}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
