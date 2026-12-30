"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { CornerDownRight, SendHorizontal } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import {
  REPLY_MAX_CHARS,
  REPLY_MAX_WORDS,
  type ReviewResponse,
  countWords,
  formatReviewDate,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

/** A sent reply, read-only. Used on the god child's Father tab and the priest's screen. */
export function ReplyBubble({
  label,
  reply,
  repliedAt,
}: {
  label: string;
  reply: string;
  repliedAt: string | null;
}) {
  const { locale } = useLocale();
  return (
    <div className="space-y-1 rounded-lg bg-secondary/70 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <CornerDownRight className="h-3.5 w-3.5 shrink-0" />
        <span>
          {label}
          {repliedAt && ` · ${formatReviewDate(repliedAt, locale)}`}
        </span>
      </p>
      <p className="whitespace-pre-wrap break-words text-sm">{reply}</p>
    </div>
  );
}

/**
 * The god child's one reply to a comment (max 50 words).
 *
 * The word limit is checked here so the god child sees it while typing, and
 * again on the server, which has the final say (anyone can call the API directly).
 */
export function ReplyForm({
  reviewId,
  onSent,
  onCancel,
  onAlreadyReplied,
}: {
  reviewId: string;
  onSent: (updated: ReviewResponse) => void;
  onCancel: () => void;
  onAlreadyReplied: () => void;
}) {
  const { t } = useLocale();
  const { isOnline } = useOnline();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const words = countWords(text);
  const tooLong = words > REPLY_MAX_WORDS || text.trim().length > REPLY_MAX_CHARS;
  const canSend = words > 0 && !tooLong && !sending && isOnline;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    try {
      const updated = await apiFetch<ReviewResponse>(`/api/me/reviews/${reviewId}/reply`, {
        method: "POST",
        body: JSON.stringify({ content: text.trim() }),
      });
      toast.success(t("father.reply_sent"));
      onSent(updated); // the parent swaps this form for the reply bubble
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Replied already, e.g. from another phone: show what's on the server
        toast.info(t("father.reply_already"));
        onAlreadyReplied();
      } else {
        toast.error(t("father.reply_failed"));
      }
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("father.reply_placeholder")}
        aria-label={t("father.reply_placeholder")}
        aria-invalid={tooLong}
        rows={3}
        autoFocus
        className={cn("resize-none bg-card", tooLong && "border-destructive focus-visible:ring-destructive")}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant={tooLong ? "destructive" : "secondary"} className="tabular-nums">
            {t("father.reply_words")
              .replace("{count}", String(words))
              .replace("{max}", String(REPLY_MAX_WORDS))}
          </Badge>
          {tooLong && (
            <span className="text-xs text-destructive" aria-live="polite">
              {t("father.reply_too_long").replace("{max}", String(REPLY_MAX_WORDS))}
            </span>
          )}
          {!isOnline && <span className="text-xs text-muted-foreground">{t("father.reply_offline")}</span>}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={sending}>
            {t("father.reply_cancel")}
          </Button>
          <Button type="submit" size="sm" className="rounded-full" disabled={!canSend}>
            <SendHorizontal />
            {t("father.reply_send")}
          </Button>
        </div>
      </div>
    </form>
  );
}
