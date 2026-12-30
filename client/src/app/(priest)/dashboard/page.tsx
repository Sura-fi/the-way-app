"use client";

import { useState, useEffect, FormEvent } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ChevronRight, ClipboardCheck, Feather } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { PresenceIndicator, PresenceChange } from "@/components/app/PresenceIndicator";
import { NotTickedTodayCard } from "@/components/app/NotTickedTodayCard";
import { TodaysAppointmentsCard } from "@/components/app/appointments/TodaysAppointmentsCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { UserSummary } from "@/lib/types";

interface QuoteResponse {
  id: string;
  content: string;
  publishedAt: string;
  publisherName: string;
}

// The API returns at most 50 per page. Enough for the overview; the full,
// searchable list is on /children.
const OVERVIEW_PAGE_SIZE = 50;

/**
 * Priest overview: today's appointments, week summaries ready for review,
 * who hasn't ticked anything today, and the quote publisher. The full
 * god-children list is on /children.
 */
export default function DashboardPage() {
  const { t } = useLocale();

  // ── Needs-review state ────────────────────────
  const [readyForReview, setReadyForReview] = useState<UserSummary[]>([]);
  const [isLoadingReview, setIsLoadingReview] = useState(true);

  // ── Quote Publish State ───────────────────────
  const [quoteText, setQuoteText] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState(false);
  const [publishError, setPublishError] = useState("");

  // ── God children whose week summary is ready (day 7) ──
  useEffect(() => {
    let cancelled = false;
    apiFetch<UserSummary[]>(`/api/users?page=1&pageSize=${OVERVIEW_PAGE_SIZE}&isActive=true`)
      .then((data) => {
        if (cancelled) return;
        setReadyForReview(
          data
            .filter((u) => u.currentDayInWeek === 7)
            .sort((a, b) => a.formalName.localeCompare(b.formalName))
        );
      })
      .catch(() => {
        // Offline / server unreachable: the card shows the empty state
      })
      .finally(() => {
        if (!cancelled) setIsLoadingReview(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live online / last-seen updates
  useHubEvent<PresenceChange>("PresenceChanged", (p) => {
    setReadyForReview((us) =>
      us.map((u) =>
        u.id === p.userId ? { ...u, isOnline: p.isOnline, lastSeenAt: p.lastSeenAt } : u
      )
    );
  });

  // ── Publish Quote ─────────────────────────────
  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setPublishError("");
    setPublishSuccess(false);

    if (!quoteText.trim()) {
      setPublishError(t("priest.quote_empty_error"));
      return;
    }

    if (quoteText.length > 500) {
      setPublishError(t("priest.quote_length_error"));
      return;
    }

    setIsPublishing(true);
    try {
      await apiFetch<QuoteResponse>("/api/quotes", {
        method: "POST",
        body: JSON.stringify({ content: quoteText }),
      });
      setPublishSuccess(true);
      setQuoteText("");
      // Auto-hide success message after 3 seconds
      setTimeout(() => setPublishSuccess(false), 3000);
    } catch (err) {
      setPublishError(errorText(err, t, "priest.publish_failed"));
    }
    setIsPublishing(false);
  };

  return (
    <div className="max-w-4xl space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-umber-deep">{t("priest.dashboard")}</h1>
        <p className="text-umber-soft text-sm mt-1">
          {t("priest.manage_subtitle")}
        </p>
      </div>

      {/* ── Who is coming today ─────────────────── */}
      <TodaysAppointmentsCard />

      {/* ── Ready for review ───────────────────── */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1 space-y-0 pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            {t("priest.needs_review_section")}
            {readyForReview.length > 0 && (
              <Badge variant="destructive" className="rounded-full">
                {readyForReview.length}
              </Badge>
            )}
          </CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/children">
              {t("priest.see_all_children")}
              <ChevronRight />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoadingReview ? (
            <>
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
            </>
          ) : readyForReview.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("priest.review_queue_empty")}</p>
          ) : (
            readyForReview.map((u) => (
              <Link
                key={u.id}
                href={`/users/${u.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-secondary"
              >
                <div className="min-w-0">
                  <p className="break-words font-medium leading-snug">{u.formalName}</p>
                  <p className="break-words font-ethiopic text-sm text-muted-foreground">{u.spiritualName}</p>
                  <PresenceIndicator isOnline={u.isOnline} lastSeenAt={u.lastSeenAt} className="mt-0.5" />
                </div>
                <Badge variant="outline" className="shrink-0" title={t("priest.day7_summary_ready")}>
                  {t("priest.week_day7").replace("{week}", String(u.currentWeekNumber))}
                </Badge>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {/* ── Nothing ticked today, with Nudge ─────── */}
      <NotTickedTodayCard />

      {/* ── Quote Publish Section (restyled in Phase 9) ── */}
      <Card className="border-l-4 border-l-primary">
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Feather className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">
              {t("priest.publish_quote")}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            {t("priest.quote_broadcast")}
          </p>

          <form onSubmit={handlePublish} className="space-y-3">
            <Textarea
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder={t("priest.quote_placeholder")}
              rows={3}
              maxLength={500}
              aria-label={t("priest.publish_quote")}
              className="resize-none font-ethiopic"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground tabular-nums">
                {quoteText.length}/500
              </span>
              <Button
                type="submit"
                size="touch"
                disabled={isPublishing || !quoteText.trim()}
              >
                {isPublishing ? (
                  <span>{t("priest.publishing")}</span>
                ) : (
                  <>
                    <Feather />
                    <span>{t("priest.publish_btn")}</span>
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Success message */}
          {publishSuccess && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-success text-sm mt-2 font-medium"
            >
              {t("priest.quote_success")}
            </motion.p>
          )}

          {/* Error message */}
          {publishError && (
            <p className="text-destructive text-sm mt-2">{publishError}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
