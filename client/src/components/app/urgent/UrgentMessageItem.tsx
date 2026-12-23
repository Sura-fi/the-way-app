"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check, CheckCheck, Reply, Siren } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatWhen, type UrgentMessage } from "@/lib/urgent";
import { cn } from "@/lib/utils";

/**
 * One urgent message. "inbox" = written to me (Mark read, Reply for Father);
 * "sent" = written by me (Sent / Seen).
 */
export function UrgentMessageItem({
  message,
  box,
  asPriest,
  highlighted,
  busy,
  onMarkRead,
  onReply,
}: {
  message: UrgentMessage;
  box: "inbox" | "sent";
  asPriest: boolean;
  highlighted?: boolean;
  busy?: boolean;
  onMarkRead?: () => void;
  onReply?: () => void;
}) {
  const { t, locale } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const unread = box === "inbox" && !message.readAt;

  // Opened from a notification: bring it into view
  useEffect(() => {
    if (highlighted) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlighted]);

  const who =
    box === "inbox"
      ? message.fromFather
        ? t("urgent.from_father")
        : message.senderName
      : message.fromFather
        ? message.recipientName
        : t("urgent.to_father");

  return (
    <div
      ref={ref}
      className={cn(
        "space-y-2 rounded-xl border bg-card p-4 transition-shadow",
        unread && "border-destructive/40 bg-destructive/5",
        highlighted && "ring-2 ring-destructive/60"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            {unread && <Siren className="h-4 w-4 shrink-0 text-destructive" />}
            {box === "sent" && <span className="text-muted-foreground">{t("urgent.to")}</span>}
            {asPriest && box === "inbox" ? (
              <Link href={`/users/${message.senderId}`} className="truncate hover:underline">
                {who}
              </Link>
            ) : (
              <span className="truncate">{who}</span>
            )}
          </p>
          <p className="text-xs text-muted-foreground">{formatWhen(message.createdAt, locale)}</p>
        </div>
        {unread && (
          <Badge variant="destructive" className="shrink-0">
            {t("urgent.new")}
          </Badge>
        )}
        {box === "sent" && (
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 text-xs",
              message.readAt ? "text-success" : "text-muted-foreground"
            )}
            title={message.readAt ? formatWhen(message.readAt, locale) : undefined}
          >
            {message.readAt ? <CheckCheck className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {message.readAt ? t("urgent.seen") : t("urgent.sent")}
          </span>
        )}
      </div>

      <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>

      {box === "inbox" && (unread || onReply) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {unread && onMarkRead && (
            <Button size="sm" variant="outline" disabled={busy} onClick={onMarkRead}>
              <Check />
              {t("urgent.mark_read")}
            </Button>
          )}
          {onReply && (
            <Button size="sm" variant="ghost" onClick={onReply}>
              <Reply />
              {t("urgent.reply")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
