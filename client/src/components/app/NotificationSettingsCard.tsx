"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Send } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";
import { type PushStatus, disablePush, enablePush, pushStatus } from "@/lib/push";
import { cn } from "@/lib/utils";

/** GET /api/notifications/settings */
interface NotificationSettings {
  pushEnabled: boolean;
  pushDevices: number;
  pushAvailable: boolean;
  telegramLinked: boolean;
}

type Status = PushStatus | "unavailable" | "failed" | "loading";

/**
 * Notification settings for God Children (Me → Notifications) and the priest
 * (profile): phone notifications on this device, and a test button.
 * The switch is about THIS phone or browser; the same person can turn them on
 * on several devices.
 */
export function NotificationSettingsCard() {
  const { t, locale } = useLocale();
  const ethiopic = locale === "am" && "font-ethiopic";
  const [status, setStatus] = useState<Status>("loading");
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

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

  const sendTest = async () => {
    setBusy(true);
    setTestResult(null);
    try {
      const reached = await apiFetch<Record<string, number>>("/api/notifications/test", { method: "POST" });
      const devices = reached.push ?? 0;
      setTestResult(
        devices > 0
          ? t("notify.test_sent_push").replace("{count}", String(devices))
          : t("notify.test_sent_app")
      );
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

        <div className="space-y-2 border-t pt-4">
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => void sendTest()}>
            <Send />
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
