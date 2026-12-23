"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Siren } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { InAppNotification } from "@/lib/urgent";
import { cn } from "@/lib/utils";

/**
 * An urgent message while the app is open: a full-screen alert instead of a
 * toast, so it can't be missed. (With the app closed, the phone notification
 * does the same job: it stays until tapped.) Mounted once in each layout.
 */
export function UrgentAlert() {
  const { t, locale } = useLocale();
  const router = useRouter();
  const [queue, setQueue] = useState<InAppNotification[]>([]);

  useHubEvent<InAppNotification>("Notification", (n) => {
    if (n.kind !== "urgent") return;
    setQueue((q) => [...q, n]);
    // A short buzz where the phone allows it (not on iPhone)
    try {
      navigator.vibrate?.([300, 120, 300]);
    } catch {
      // ignore
    }
  });

  const current = queue[0];
  const lang = locale === "am" ? "am" : "en";
  const dismiss = () => setQueue((q) => q.slice(1));

  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && dismiss()}>
      {current && (
        <DialogContent
          className={cn(
            "flex h-[100dvh] max-w-none flex-col items-center justify-center gap-6 border-0 bg-destructive p-8 text-center text-destructive-foreground sm:h-auto sm:max-w-md sm:rounded-2xl",
            "[&>button]:text-destructive-foreground",
            locale === "am" && "font-ethiopic"
          )}
        >
          <span className="flex h-20 w-20 animate-pulse items-center justify-center rounded-full bg-destructive-foreground/15">
            <Siren className="h-10 w-10" />
          </span>
          <div className="space-y-3">
            <DialogTitle className="text-2xl font-bold leading-snug">{current.title[lang]}</DialogTitle>
            <DialogDescription className="whitespace-pre-wrap break-words text-lg leading-relaxed text-destructive-foreground/90">
              {current.body[lang]}
            </DialogDescription>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-3">
            <Button
              size="touch"
              variant="secondary"
              className="w-full text-base font-semibold"
              onClick={() => {
                dismiss();
                router.push(current.url);
              }}
            >
              {t("urgent.open")}
            </Button>
            <Button
              size="touch"
              variant="ghost"
              className="w-full text-destructive-foreground hover:bg-destructive-foreground/10 hover:text-destructive-foreground"
              onClick={dismiss}
            >
              {t("urgent.later")}
            </Button>
          </div>
          {queue.length > 1 && (
            <p className="text-sm text-destructive-foreground/80">
              {t("urgent.more_waiting").replace("{count}", String(queue.length - 1))}
            </p>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
