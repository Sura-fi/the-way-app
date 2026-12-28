"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Props {
  linked: boolean;
  /** The bot's username, shown so people can check messages come from the real bot. */
  bot: string;
  /** Re-reads the notification settings (after linking or unlinking). */
  onChange: () => Promise<void> | void;
}

interface PendingLink {
  url: string;
  expiresAt: number;
}

/**
 * Connect Telegram, in two taps:
 *  1. "Connect Telegram" asks the server for a one-time link (10 minutes).
 *  2. "Open Telegram" is a real link the person taps, and the phone opens the
 *     Telegram app. (Opening it by itself once the server answers would count
 *     as a pop-up on some phones: browsers only trust a direct tap.)
 * In Telegram they tap Start. The server links the chat and tells this screen
 * over SignalR ("TelegramLinked"), so it turns to "Connected" by itself.
 */
export function TelegramConnect({ linked, bot, onChange }: Props) {
  const { t } = useLocale();
  const [pending, setPending] = useState<PendingLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useHubEvent("TelegramLinked", () => {
    setPending(null);
    setMessage(null);
    toast.success(t("notify.telegram_connected_toast"));
    void onChange();
  });

  // Linked (live message or a re-read): stop waiting
  useEffect(() => {
    if (linked) setPending(null);
  }, [linked]);

  // While waiting: coming back from the Telegram app re-reads the settings, in
  // case the live message was missed (phones pause pages in the background),
  // and the link expires on time.
  useEffect(() => {
    if (!pending) return;
    const expire = () => {
      setPending(null);
      setMessage({ text: t("notify.telegram_expired"), error: false });
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() >= pending.expiresAt) expire();
      else void onChange();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setTimeout(expire, Math.max(0, pending.expiresAt - Date.now()));
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(timer);
    };
  }, [pending, onChange, t]);

  const connect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const link = await apiFetch<{ url: string; expiresAt: string }>("/api/notifications/telegram/link", {
        method: "POST",
      });
      setPending({ url: link.url, expiresAt: new Date(link.expiresAt).getTime() });
    } catch {
      setMessage({ text: t("notify.telegram_failed"), error: true });
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/api/notifications/telegram", { method: "DELETE" });
      await onChange();
    } catch {
      setMessage({ text: t("notify.telegram_failed"), error: true });
    } finally {
      setBusy(false);
    }
  };

  const hint = linked
    ? t("notify.telegram_linked").replace("{bot}", bot)
    : pending
      ? t("notify.telegram_waiting")
      : t("notify.telegram_desc");

  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Send className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <p className="text-base font-semibold">{t("notify.telegram_title")}</p>
            {linked && <Badge variant="success">{t("notify.telegram_on")}</Badge>}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground" aria-live="polite">
            {hint}
          </p>
          {message && (
            <p
              className={cn("text-sm leading-relaxed", message.error ? "text-destructive" : "text-muted-foreground")}
              aria-live="polite"
            >
              {message.text}
            </p>
          )}
        </div>

        {linked ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void disconnect()}>
            {t("notify.telegram_disconnect")}
          </Button>
        ) : pending ? (
          <Button asChild className="w-full">
            <a href={pending.url} target="_blank" rel="noopener noreferrer">
              <Send />
              {t("notify.telegram_open")}
            </a>
          </Button>
        ) : (
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => void connect()}>
            <Send />
            {t("notify.telegram_connect")}
          </Button>
        )}
      </div>
    </div>
  );
}
