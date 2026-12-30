"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { ChildPicker, type PickedChild } from "@/components/app/ChildPicker";
import { ModeLine } from "@/components/app/appointments/AppointmentCard";
import { ModePicker } from "@/components/app/appointments/ModePicker";
import { TimeField } from "@/components/app/appointments/TimeField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import {
  NOTE_MAX,
  PURPOSES,
  formatDay,
  formatTimeRange,
  groupByDay,
  isUpcoming,
  useSchedule,
  type Appointment,
  type AppointmentMode,
  type AppointmentPurpose,
  type ScheduleSlot,
} from "@/lib/appointments";
import { todayYmd } from "@/lib/dates";
import { formatEthiopianRange, parseClock } from "@/lib/ethiopianClock";
import { cn } from "@/lib/utils";

/**
 * Father books for a god child: pick the child, then one of his open times
 * or any other time (e.g. agreed on the phone), what it's for, and a note.
 * The child is told at once.
 */
export function BookForSheet({
  open,
  onOpenChange,
  onBooked,
  initialSlot,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBooked: () => void;
  /** "Book for…" on an open time starts with that time chosen. */
  initialSlot?: ScheduleSlot | null;
}) {
  const { t, locale } = useLocale();
  const [child, setChild] = useState<PickedChild | null>(null);

  useEffect(() => {
    if (open) setChild(null);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn("mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl", locale === "am" && "font-ethiopic")}
      >
        <SheetHeader className="text-left">
          <SheetTitle>{t("appointments.book_for_title")}</SheetTitle>
          <SheetDescription>{child ? t("appointments.book_for_desc") : t("appointments.pick_child")}</SheetDescription>
        </SheetHeader>
        {child ? (
          <BookForForm
            child={child}
            onChangeChild={() => setChild(null)}
            initialSlot={initialSlot ?? null}
            onDone={() => {
              onBooked();
              onOpenChange(false);
            }}
          />
        ) : (
          <ChildPicker onPick={setChild} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function BookForForm({
  child,
  onChangeChild,
  initialSlot,
  onDone,
}: {
  child: PickedChild;
  onChangeChild: () => void;
  initialSlot: ScheduleSlot | null;
  onDone: () => void;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const today = todayYmd();
  const [endYmd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 61);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  // Only mounted while the sheet is open, so this loads just then
  const { schedule } = useSchedule(today, endYmd);
  const openSlots = useMemo(
    () => (schedule?.slots ?? []).filter((s) => !s.booking && isUpcoming(s)),
    [schedule]
  );

  const [kind, setKind] = useState<"slot" | "free">("slot");
  const [slotId, setSlotId] = useState<string | null>(initialSlot?.id ?? null);
  const [date, setDate] = useState(today);
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("10:30");
  const [mode, setMode] = useState<AppointmentMode>("InPerson");
  const [location, setLocation] = useState("");
  const [purpose, setPurpose] = useState<AppointmentPurpose>("Confession");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // No open times at all: go straight to "Another time"
  useEffect(() => {
    if (schedule && openSlots.length === 0 && !initialSlot) setKind("free");
  }, [schedule, openSlots.length, initialSlot]);

  const ready = kind === "slot" ? !!slotId : !!date && start < end;

  const submit = async () => {
    setBusy(true);
    try {
      const body =
        kind === "slot"
          ? { slotId, purpose, note: note.trim() || null }
          : { localDate: date, start, end, mode, location: location.trim() || null, purpose, note: note.trim() || null };
      const a = await apiFetch<Appointment>(`/api/appointments/for/${child.id}`, { method: "POST", body: JSON.stringify(body) });
      toast.success(t("appointments.booked_for").replace("{name}", a.godChildName));
      onDone();
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 409) toast.error(kind === "slot" ? t("appointments.just_taken") : t("appointments.overlap"));
      else if (status === 400) toast.error(kind === "slot" ? t("appointments.started") : t("appointments.invalid_time"));
      else if (status === 404) toast.error(t("appointments.not_found"));
      else toast.error(t("appointments.book_failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
        <span className="truncate font-medium">{child.name}</span>
        <Button variant="ghost" size="sm" onClick={onChangeChild}>
          <ChevronLeft />
          {t("urgent.change")}
        </Button>
      </div>

      <Tabs value={kind} onValueChange={(v) => setKind(v as "slot" | "free")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="slot">{t("appointments.on_open_time")}</TabsTrigger>
          <TabsTrigger value="free">{t("appointments.other_time")}</TabsTrigger>
        </TabsList>

        <TabsContent value="slot" className="mt-3">
          {schedule === null ? (
            <Skeleton className="h-32 rounded-lg" />
          ) : openSlots.length === 0 ? (
            <p className="rounded-lg bg-muted p-3 text-sm">{t("appointments.no_open_yours")}</p>
          ) : (
            <div className="max-h-[40dvh] space-y-3 overflow-y-auto pr-1">
              {groupByDay(openSlots).map(([day, slots]) => (
                <div key={day} className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">{formatDay(day, locale)}</p>
                  {slots.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={slotId === s.id}
                      onClick={() => setSlotId(s.id)}
                      className={cn(
                        "flex min-h-[48px] w-full flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        slotId === s.id ? "border-primary bg-primary/10" : "hover:bg-secondary"
                      )}
                    >
                      <span className="font-semibold tabular-nums">{formatTimeRange(s.startUtc, s.endUtc, locale)}</span>
                      <ModeLine mode={s.mode} location={s.location} />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="free" className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="bookfor-date">{t("appointments.date")}</Label>
            <Input id="bookfor-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className="h-11" />
          </div>
          <TimeField id="bookfor-start" label={t("appointments.from")} value={start} onChange={setStart} />
          <TimeField id="bookfor-end" label={t("appointments.to")} value={end} onChange={setEnd} />
          {start >= end ? (
            <p className="text-sm text-destructive">{t("appointments.end_after_start")}</p>
          ) : (
            date && (
              <p className="rounded-lg bg-secondary/70 p-3 text-sm font-semibold" aria-live="polite">
                {formatDay(date, locale)} · {formatEthiopianRange(parseClock(start), parseClock(end), locale)}
              </p>
            )
          )}
          <ModePicker mode={mode} onMode={setMode} location={location} onLocation={setLocation} idPrefix="bookfor" />
        </TabsContent>
      </Tabs>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("appointments.purpose")}</legend>
        <RadioGroup value={purpose} onValueChange={(v) => setPurpose(v as AppointmentPurpose)} className="grid-cols-3 gap-2">
          {PURPOSES.map((p) => (
            <Label
              key={p}
              htmlFor={`bookfor-purpose-${p}`}
              className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-2 text-xs font-normal has-[[data-state=checked]]:border-primary"
            >
              <RadioGroupItem id={`bookfor-purpose-${p}`} value={p} />
              {t(`appointments.purpose_${p}`)}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="bookfor-note">{t("appointments.note_optional")}</Label>
        <Textarea
          id="bookfor-note"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
          maxLength={NOTE_MAX}
          rows={2}
        />
      </div>

      {!isOnline && <p className="text-sm text-destructive">{t("appointments.offline")}</p>}
      <Button size="touch" className="w-full" disabled={busy || !ready || !isOnline} onClick={() => void submit()}>
        <CalendarCheck />
        {t("appointments.book_for_confirm").replace("{name}", child.name)}
      </Button>
    </div>
  );
}
