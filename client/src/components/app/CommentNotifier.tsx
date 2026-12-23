"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, X } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { ReviewResponse, getNotifiedReviewIds, markReviewsNotified } from "@/lib/reviews";

/**
 * In-app pop-up for the God Child: "You received a comment from …".
 * Tapping it opens the comment on the Father tab.
 */
export default function CommentNotifier() {
  const { t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState<ReviewResponse[]>([]);

  // Comments that arrived while the app was closed
  useEffect(() => {
    apiFetch<ReviewResponse[]>("/api/me/reviews/pending")
      .then((list) => {
        const notified = getNotifiedReviewIds();
        setPending(list.filter((r) => !notified.has(r.id)));
      })
      .catch(() => {
        // Offline — they'll show next time
      });
  }, []);

  // Comments written while the app is open
  useHubEvent<ReviewResponse>("ReviewReceived", (review) => {
    setPending((p) => (p.some((r) => r.id === review.id) ? p : [review, ...p]));
  });

  // On the Father tab the comments are already on screen (new ones are added
  // there live), so count them as seen instead of covering the page with a pop-up.
  const onFatherTab = pathname === "/father" || (pathname?.startsWith("/father/") ?? false);
  useEffect(() => {
    if (!onFatherTab || pending.length === 0) return;
    markReviewsNotified(pending.map((r) => r.id));
    setPending([]);
  }, [onFatherTab, pending]);

  const newest = pending[0];

  const dismiss = () => {
    markReviewsNotified(pending.map((r) => r.id));
    setPending([]);
  };

  const open = () => {
    if (!newest) return;
    dismiss();
    router.push(`/father?review=${newest.id}`);
  };

  const title = !newest
    ? ""
    : pending.length === 1
    ? t("notify.comment_one").replace("{name}", newest.priestName)
    : t("notify.comment_many")
        .replace("{count}", String(pending.length))
        .replace("{name}", newest.priestName);

  return (
    <AnimatePresence>
      {newest && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ type: "spring", damping: 24, stiffness: 280 }}
          className="fixed top-3 inset-x-0 z-[45] px-4"
          data-popup // WhatsNew waits until this is gone
        >
          <Card className="max-w-lg mx-auto flex items-start gap-3 rounded-2xl border-primary/40 shadow-xl p-4">
            <button
              type="button"
              onClick={open}
              className="flex-1 flex items-start gap-3 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="w-9 h-9 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold font-ethiopic leading-snug">
                  {title}
                </span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  {t("notify.tap_to_open").replace("{week}", String(newest.weekNumber))}
                </span>
              </span>
            </button>
            {/* 44px tap target; the negative margin keeps the card's padding as it was */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={dismiss}
              className="-mr-2 -mt-2 h-11 w-11 shrink-0 text-muted-foreground/60 hover:text-muted-foreground"
              aria-label={t("notify.dismiss")}
            >
              <X />
            </Button>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
