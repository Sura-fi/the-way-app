"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import type { UserSummary } from "@/lib/types";
import { URGENT_MAX_LENGTH, formatWhen, type UrgentMessage, type UrgentQuota } from "@/lib/urgent";
import { cn } from "@/lib/utils";

interface Recipient {
  id: string;
  name: string;
}

/**
 * Writing an urgent message, in a sheet from the bottom of the screen.
 * A god child writes to Father (and sees how many are left this week);
 * Father picks a god child first, unless one is given (Reply).
 */
export function UrgentComposer({
  open,
  onOpenChange,
  asPriest,
  recipient: initialRecipient,
  quota,
  onSent,
  onLimit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asPriest: boolean;
  recipient?: Recipient | null;
  quota?: UrgentQuota | null;
  onSent: (message: UrgentMessage) => void;
  /** Over the limit (429): the caller reloads the quota to show the reset date. */
  onLimit?: () => void;
}) {
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const [recipient, setRecipient] = useState<Recipient | null>(initialRecipient ?? null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [limitHit, setLimitHit] = useState(false);

  // Each time it opens: start from what the caller gave
  useEffect(() => {
    if (open) {
      setRecipient(initialRecipient ?? null);
      setLimitHit(false);
    }
  }, [open, initialRecipient]);

  const left = quota ? Math.max(0, quota.limit - quota.used) : null;
  const blocked = !asPriest && (limitHit || left === 0);
  const trimmed = text.trim();

  const send = async () => {
    setSending(true);
    try {
      const message = await apiFetch<UrgentMessage>("/api/urgent", {
        method: "POST",
        body: JSON.stringify({ content: trimmed, recipientId: asPriest ? recipient?.id : undefined }),
      });
      setText("");
      onSent(message);
      onOpenChange(false);
      toast.success(asPriest ? t("urgent.sent_to").replace("{name}", message.recipientName) : t("urgent.sent_father"));
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setLimitHit(true);
        onLimit?.();
      } else {
        toast.error(t("urgent.send_failed"));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn("mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl", locale === "am" && "font-ethiopic")}
      >
        <SheetHeader className="text-left">
          <SheetTitle>{asPriest ? t("urgent.new_title") : t("urgent.child_title")}</SheetTitle>
          <SheetDescription>{asPriest ? t("urgent.priest_desc") : t("urgent.child_desc")}</SheetDescription>
        </SheetHeader>

        {asPriest && !recipient ? (
          <ChildPicker onPick={setRecipient} />
        ) : (
          <div className="mt-4 space-y-3">
            {asPriest && recipient && (
              <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <span className="truncate font-medium">{recipient.name}</span>
                {!initialRecipient && (
                  <Button variant="ghost" size="sm" onClick={() => setRecipient(null)}>
                    <ChevronLeft />
                    {t("urgent.change")}
                  </Button>
                )}
              </div>
            )}

            {blocked ? (
              <p className="rounded-lg bg-destructive/10 p-3 text-sm leading-relaxed text-destructive" aria-live="polite">
                {quota?.resetsAt
                  ? t("urgent.limit_until").replace("{date}", formatWhen(quota.resetsAt, locale))
                  : t("urgent.limit_reached")}{" "}
                {t("urgent.limit_hint")}
              </p>
            ) : (
              <>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, URGENT_MAX_LENGTH))}
                  placeholder={asPriest ? t("urgent.placeholder_priest") : t("urgent.placeholder_child")}
                  rows={5}
                  maxLength={URGENT_MAX_LENGTH}
                  autoFocus
                  aria-label={t("urgent.message")}
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {!asPriest && left !== null && quota
                      ? t("urgent.left_this_week").replace("{left}", String(left)).replace("{limit}", String(quota.limit))
                      : ""}
                  </span>
                  <span className="tabular-nums">
                    {text.length}/{URGENT_MAX_LENGTH}
                  </span>
                </div>
                {!isOnline && <p className="text-sm text-destructive">{t("urgent.offline")}</p>}
                <Button
                  size="touch"
                  variant="destructive"
                  className="w-full"
                  disabled={sending || !isOnline || trimmed.length === 0 || (asPriest && !recipient)}
                  onClick={() => void send()}
                >
                  <Send />
                  {t("urgent.send")}
                </Button>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Father: find a god child by name. */
function ChildPicker({ onPick }: { onPick: (r: Recipient) => void }) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [children, setChildren] = useState<UserSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      apiFetch<UserSummary[]>(`/api/users?search=${encodeURIComponent(search)}&isActive=true&page=1&pageSize=20`)
        .then((list) => !cancelled && setChildren(list))
        .catch(() => !cancelled && setChildren([]));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="mt-4 space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("priest.search")}
          className="h-11 pl-9"
          aria-label={t("priest.search")}
          autoFocus
        />
      </div>
      <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
        {children === null ? null : children.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">{t("priest.no_users")}</p>
        ) : (
          children.map((c) => (
            <button
              key={c.id}
              onClick={() => onPick({ id: c.id, name: c.formalName })}
              className="flex min-h-[44px] w-full flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-secondary"
            >
              <span className="font-medium">{c.formalName}</span>
              <span className="font-ethiopic text-sm text-muted-foreground">{c.spiritualName}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
