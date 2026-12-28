"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { MODE_ICONS } from "@/components/app/appointments/AppointmentCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOCATION_MAX, MODES, type AppointmentMode } from "@/lib/appointments";
import { cn } from "@/lib/utils";

/** Native <select>, styled like the inputs: opens the phone's own picker. */
export const selectClass =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** In person / Phone / Online as three big buttons, then where (or how). */
export function ModePicker({
  mode,
  onMode,
  location,
  onLocation,
  idPrefix,
}: {
  mode: AppointmentMode;
  onMode: (mode: AppointmentMode) => void;
  location: string;
  onLocation: (location: string) => void;
  idPrefix: string;
}) {
  const { t } = useLocale();
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">{t("appointments.mode")}</legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {MODES.map((m) => {
            const Icon = MODE_ICONS[m];
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onMode(m)}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border px-2 text-xs transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary/10 font-semibold text-primary" : "hover:bg-secondary"
                )}
              >
                <Icon className="h-5 w-5" />
                {t(`appointments.mode_${m}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-location`}>{t("appointments.location_optional")}</Label>
        <Input
          id={`${idPrefix}-location`}
          value={location}
          onChange={(e) => onLocation(e.target.value.slice(0, LOCATION_MAX))}
          maxLength={LOCATION_MAX}
          placeholder={t(`appointments.location_placeholder_${mode}`)}
          className="h-11"
        />
      </div>
    </div>
  );
}
