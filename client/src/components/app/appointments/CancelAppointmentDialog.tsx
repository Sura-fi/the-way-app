"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import { NOTE_MAX, formatDay, formatTimeRange, localYmdOf, type Appointment } from "@/lib/appointments";

/**
 * "Cancel this appointment?" with an optional reason, which the other side
 * sees in their notification. Both Father and the god child use it.
 */
export function CancelAppointmentDialog({
  appointment,
  asPriest,
  onOpenChange,
  onCancelled,
}: {
  appointment: Appointment | null;
  asPriest: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: (id: string) => void;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (appointment) setReason("");
  }, [appointment]);

  const confirm = async () => {
    if (!appointment) return;
    setBusy(true);
    try {
      await apiFetch(`/api/appointments/${appointment.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() || null }),
      });
      onCancelled(appointment.id);
      onOpenChange(false);
      toast.success(
        asPriest
          ? t("appointments.cancelled_toast_child").replace("{name}", appointment.godChildName)
          : t("appointments.cancelled_toast_father")
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.info(t("appointments.cancel_too_late"));
        onCancelled(appointment.id);
        onOpenChange(false);
      } else {
        toast.error(t("appointments.cancel_failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={appointment !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent className={locale === "am" ? "font-ethiopic" : undefined}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("appointments.cancel_title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {appointment &&
              `${asPriest ? `${appointment.godChildName} · ` : ""}${formatDay(localYmdOf(appointment.startUtc), locale)} · ${formatTimeRange(
                appointment.startUtc,
                appointment.endUtc,
                locale
              )}. ${asPriest ? t("appointments.cancel_desc_child") : t("appointments.cancel_desc_father")}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">{t("appointments.reason_optional")}</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, NOTE_MAX))}
            maxLength={NOTE_MAX}
            rows={2}
          />
        </div>
        {!isOnline && <p className="text-sm text-destructive">{t("appointments.offline")}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("appointments.keep")}</AlertDialogCancel>
          {/* A plain Button, not AlertDialogAction: the dialog stays open until the server answers */}
          <Button variant="destructive" disabled={busy || !isOnline} onClick={() => void confirm()}>
            {t("appointments.cancel_confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
