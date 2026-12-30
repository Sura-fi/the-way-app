"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { ModePicker, selectClass } from "@/components/app/appointments/ModePicker";
import { TimeField } from "@/components/app/appointments/TimeField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api";
import { formatDay, formatOtherDay, type AppointmentMode } from "@/lib/appointments";
import { todayYmd } from "@/lib/dates";
import { formatEthiopianRange, parseClock } from "@/lib/ethiopianClock";
import { cn } from "@/lib/utils";

const SLOT_LENGTHS = [15, 20, 30, 45, 60, 90, 120];
const REPEATS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Father opens times: a day, from–to, cut into equal slots, optionally the
 * same weekday for the next weeks. The server makes the slots in his time
 * zone and skips past times and times he has already opened.
 */
export function AddAvailabilitySheet({
  open,
  onOpenChange,
  onAdded,
  initialDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
  initialDate?: string | null;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const [date, setDate] = useState(todayYmd());
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("12:00");
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [mode, setMode] = useState<AppointmentMode>("InPerson");
  const [location, setLocation] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setDate(initialDate && initialDate >= todayYmd() ? initialDate : todayYmd());
  }, [open, initialDate]);

  const perDay = useMemo(() => {
    const span = minutesOf(end) - minutesOf(start);
    return span > 0 ? Math.floor(span / slotMinutes) : 0;
  }, [start, end, slotMinutes]);
  const valid = !!date && perDay > 0;

  const submit = async () => {
    setBusy(true);
    try {
      const r = await apiFetch<{ created: number; skipped: number }>("/api/schedule/availability", {
        method: "POST",
        body: JSON.stringify({ localDate: date, start, end, slotMinutes, mode, location: location.trim() || null, repeatWeeks }),
      });
      if (r.created > 0) {
        toast.success(
          t("appointments.added").replace("{count}", String(r.created)) +
            (r.skipped > 0 ? ` ${t("appointments.added_skipped").replace("{count}", String(r.skipped))}` : "")
        );
        onAdded();
        onOpenChange(false);
      } else {
        toast.info(t("appointments.added_none"));
      }
    } catch {
      toast.error(t("appointments.add_failed"));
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
          <SheetTitle>{t("appointments.add_title")}</SheetTitle>
          <SheetDescription>{t("appointments.add_desc")}</SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="avail-date">{t("appointments.date")}</Label>
            <Input
              id="avail-date"
              type="date"
              value={date}
              min={todayYmd()}
              onChange={(e) => setDate(e.target.value)}
              className="h-11"
            />
            {date && (
              <p className="text-xs text-muted-foreground">
                {formatDay(date, locale)} · {formatOtherDay(date, locale)}
              </p>
            )}
          </div>

          <TimeField id="avail-start" label={t("appointments.from")} value={start} onChange={setStart} />
          <TimeField id="avail-end" label={t("appointments.to")} value={end} onChange={setEnd} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="avail-length">{t("appointments.slot_length")}</Label>
              <select
                id="avail-length"
                value={slotMinutes}
                onChange={(e) => setSlotMinutes(Number(e.target.value))}
                className={selectClass}
              >
                {SLOT_LENGTHS.map((m) => (
                  <option key={m} value={m}>
                    {t("appointments.minutes").replace("{count}", String(m))}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="avail-repeat">{t("appointments.repeat")}</Label>
              <select
                id="avail-repeat"
                value={repeatWeeks}
                onChange={(e) => setRepeatWeeks(Number(e.target.value))}
                className={selectClass}
              >
                {REPEATS.map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? t("appointments.repeat_none") : t("appointments.repeat_weeks").replace("{count}", String(n + 1))}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ModePicker mode={mode} onMode={setMode} location={location} onLocation={setLocation} idPrefix="avail" />

          <div className={cn("rounded-lg p-3 text-sm", valid ? "bg-secondary/70" : "bg-destructive/10 text-destructive")} aria-live="polite">
            {valid ? (
              <>
                <p className="font-semibold">
                  {formatDay(date, locale)} · {formatEthiopianRange(parseClock(start), parseClock(end), locale)}
                </p>
                <p>
                  {t("appointments.preview")
                    .replace("{count}", String(perDay * (repeatWeeks + 1)))
                    .replace("{minutes}", String(slotMinutes))}
                </p>
              </>
            ) : (
              <p>{t("appointments.end_after_start")}</p>
            )}
          </div>

          {!isOnline && <p className="text-sm text-destructive">{t("appointments.offline")}</p>}
          <Button size="touch" className="w-full" disabled={busy || !valid || !isOnline} onClick={() => void submit()}>
            <CalendarPlus />
            {t("appointments.add_confirm")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
