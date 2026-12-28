"use client";

import { useCallback, useEffect, useState } from "react";
import { AlarmClock, Bell, BellRing } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TelegramConnect } from "@/components/app/TelegramConnect";
import { apiFetch } from "@/lib/api";
import { formatClock } from "@/lib/dates";
import { type PushStatus, disablePush, enablePush, pushStatus } from "@/lib/push";
import { cn } from "@/lib/utils";

/** GET /api/notifications/settings */
interface NotificationSettings {
  pushEnabled: boolean;
  pushDevices: number;
  pushAvailable: boolean;
  telegramLinked: boolean;
  telegramAvailable: boolean;
  telegramBot: string | null;
  morningEnabled: boolean;
  morningTime: string; // "HH:mm", the person's own local time
  eveningEnabled: boolean;
  eveningTime: string;
}

type ReminderPatch = Partial<Pick<NotificationSettings, "morningEnabled" | "morningTime" | "eveningEnabled" | "eveningTime">>;

// Every half hour; the server keeps morning before noon and evening after it.
const halfHours = (fromHour: number, toHour: number) =>
  Array.from({ length: (toHour - fromHour) * 2 }, (_, i) => {
    const minutes = fromHour * 60 + i * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
  });
const MORNING_TIMES = halfHours(4, 12); // 04:00 … 11:30
const EVENING_TIMES = halfHours(12, 24); // 12:00 … 23:30

type Status = PushStatus | "unavailable" | "failed" | "loading";

/**
 * Notification settings for God Children (Me → Notifications) and the priest
 * (profile): phone notifications on this device, Telegram, daily reminders
 * (God Children only), and a test button.
 * The switch is about THIS phone or browser; the same person can turn them on
 * on several devices.
 */
export function NotificationSettingsCard() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const ethiopic = locale === "am" && "font-ethiopic";
  const [status, setStatus] = useState<Status>("loading");
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState(false);

  const refresh = useCallback(async () => {
    const [device, server] = await Promise.all([
      pushStatus(),
      apiFetch<NotificationSettings>("/api/notifications/settings").catch(() => null),
    ]);
    setSettings(server);
    setStatus(server && !server.pushAvailable && device !== "unsupported" && device !== "ios-install" ? "unavailable" : device);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = async (on: boolean) => {
    setBusy(true);
    setTestResult(null);
    try {
      if (on) {
        const result = await enablePush();
        if (result === "on" && settings && !settings.pushEnabled) {
          await apiFetch("/api/notifications/settings", { method: "PUT", body: JSON.stringify({ pushEnabled: true }) });
        }
        if (result !== "on") setStatus(result);
      } else {
        await disablePush();
      }
      await refresh();
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  };

  // Shown at once, then replaced by what the server saved (or undone on failure).
  const saveReminders = async (patch: ReminderPatch) => {
    if (!settings) return;
    const before = settings;
    setSettings({ ...settings, ...patch });
    setReminderError(false);
    try {
      setSettings(
        await apiFetch<NotificationSettings>("/api/notifications/settings", {
          method: "PUT",
          body: JSON.stringify(patch),
        })
      );
    } catch {
      setSettings(before);
      setReminderError(true);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    setTestResult(null);
    try {
      const reached = await apiFetch<Record<string, number>>("/api/notifications/test", { method: "POST" });
      const devices = reached.push ?? 0;
      const parts: string[] = [];
      if (devices > 0) parts.push(t("notify.test_sent_push").replace("{count}", String(devices)));
      if ((reached.telegram ?? 0) > 0) parts.push(t("notify.test_sent_telegram"));
      setTestResult(parts.length > 0 ? parts.join(" ") : t("notify.test_sent_app"));
    } catch {
      setTestResult(t("notify.test_failed"));
    } finally {
      setBusy(false);
    }
  };

  const on = status === "on";
  const canToggle = status === "on" || status === "off" || status === "failed";
  const hint: Record<Status, string> = {
    loading: "",
    on: t("notify.push_on"),
    off: t("notify.push_off"),
    denied: t("notify.push_denied"),
    "ios-install": t("notify.push_ios"),
    unsupported: t("notify.push_unsupported"),
    unavailable: t("notify.push_unavailable"),
    failed: t("notify.push_failed"),
  };
  const otherDevices = settings ? settings.pushDevices - (on ? 1 : 0) : 0;
  // An older API (mid-deploy, the client can ship first) doesn't send reminder times yet.
  const remindersSupported = typeof settings?.morningTime === "string" && typeof settings.eveningTime === "string";

  return (
    <Card>
      <CardContent className={cn("space-y-4 p-5", ethiopic)}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Bell className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="push-switch" className="text-base font-semibold">
                {t("notify.push_title")}
              </Label>
              <Switch
                id="push-switch"
                checked={on}
                disabled={busy || !canToggle}
                onCheckedChange={(next) => void toggle(next)}
              />
            </div>
            <p
              className={cn(
                "text-sm leading-relaxed",
                status === "denied" || status === "failed" ? "text-destructive" : "text-muted-foreground"
              )}
              aria-live="polite"
            >
              {hint[status]}
            </p>
            {otherDevices > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("notify.other_devices").replace("{count}", String(otherDevices))}
              </p>
            )}
          </div>
        </div>

        {settings?.telegramAvailable && settings.telegramBot && (
          <div className="border-t pt-4">
            <TelegramConnect linked={settings.telegramLinked} bot={settings.telegramBot} onChange={refresh} />
          </div>
        )}

        {user?.role === "GodChild" && settings && remindersSupported && (
          <div className="space-y-4 border-t pt-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <AlarmClock className="h-5 w-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-base font-semibold">{t("notify.reminders_title")}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{t("notify.reminders_desc")}</p>
              </div>
            </div>
            <ReminderRow
              id="morning"
              label={t("notify.morning")}
              timeLabel={t("notify.reminder_time")}
              enabled={settings.morningEnabled}
              time={settings.morningTime}
              times={MORNING_TIMES}
              locale={locale}
              onEnabled={(on) => void saveReminders({ morningEnabled: on })}
              onTime={(time) => void saveReminders({ morningTime: time })}
            />
            <ReminderRow
              id="evening"
              label={t("notify.evening")}
              hint={t("notify.evening_hint")}
              timeLabel={t("notify.reminder_time")}
              enabled={settings.eveningEnabled}
              time={settings.eveningTime}
              times={EVENING_TIMES}
              locale={locale}
              onEnabled={(on) => void saveReminders({ eveningEnabled: on })}
              onTime={(time) => void saveReminders({ eveningTime: time })}
            />
            {reminderError && (
              <p className="text-sm text-destructive" aria-live="polite">
                {t("notify.reminders_failed")}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2 border-t pt-4">
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => void sendTest()}>
            <BellRing />
            {t("notify.test")}
          </Button>
          {testResult && (
            <p className="text-center text-sm text-muted-foreground" aria-live="polite">
              {testResult}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * One reminder: a switch and a time. The time is a native <select>: it opens
 * the phone's own picker (big, familiar, works on old phones) and needs no
 * extra component code.
 */
function ReminderRow(props: {
  id: string;
  label: string;
  hint?: string;
  timeLabel: string;
  enabled: boolean;
  time: string;
  times: string[];
  locale: string;
  onEnabled: (on: boolean) => void;
  onTime: (time: string) => void;
}) {
  const { id, label, hint, timeLabel, enabled, time, times, locale, onEnabled, onTime } = props;
  // A time saved some other way (not on the half hour) still shows up
  const options = times.includes(time) ? times : [...times, time].sort();
  return (
    <div className="space-y-2 pl-[52px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Label htmlFor={`${id}-switch`} className="text-sm font-medium">
            {label}
          </Label>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        <Switch id={`${id}-switch`} checked={enabled} onCheckedChange={onEnabled} />
      </div>
      <select
        aria-label={`${label}: ${timeLabel}`}
        value={time}
        disabled={!enabled}
        onChange={(e) => onTime(e.target.value)}
        className="h-9 w-36 rounded-md border border-input bg-background px-2 text-sm tabular-nums shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((value) => (
          <option key={value} value={value}>
            {formatClock(value, locale)}
          </option>
        ))}
      </select>
    </div>
  );
}
