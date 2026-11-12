"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, Clock, Cross, MessageSquare, Phone, Siren } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { Avatar } from "@/components/app/Avatar";
import { ComingSoon } from "@/components/app/ComingSoon";
import { PresenceIndicator, type PresenceChange } from "@/components/app/PresenceIndicator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import {
  type ReviewResponse,
  formatReviewDate,
  getDaysRemaining,
  getExpiryStyle,
  markReviewsNotified,
} from "@/lib/reviews";
import type { PriestInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

// useSearchParams needs a Suspense boundary for the production build (Next 14)
export default function FatherPage() {
  return (
    <Suspense fallback={<FatherSkeleton />}>
      <FatherContent />
    </Suspense>
  );
}

function FatherSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-36 rounded-xl" />
    </div>
  );
}

function FatherContent() {
  const { t } = useLocale();
  // ?review=<id> comes from the "new comment" pop-up (and old /history links)
  const focusReviewId = useSearchParams().get("review");

  const [priest, setPriest] = useState<PriestInfo | null>(null);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [amenBusy, setAmenBusy] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // ── Load Father + all of his comments ─────────
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      apiFetch<PriestInfo>("/api/me/priest"),
      apiFetch<ReviewResponse[]>("/api/me/reviews"),
    ]).then(([p, r]) => {
      if (cancelled) return;
      if (p.status === "fulfilled") setPriest(p.value);
      if (r.status === "fulfilled") setReviews(r.value);
      setFailed(r.status === "rejected");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Live updates ──────────────────────────────
  useHubEvent<PresenceChange>("PresenceChanged", (p) => {
    setPriest((pr) =>
      pr && pr.id === p.userId ? { ...pr, isOnline: p.isOnline, lastSeenAt: p.lastSeenAt } : pr
    );
  });

  useHubEvent<ReviewResponse>("ReviewReceived", (review) => {
    setReviews((rs) => (rs.some((r) => r.id === review.id) ? rs : [review, ...rs]));
  });

  // ── Scroll to (and briefly highlight) the comment opened from the pop-up ──
  useEffect(() => {
    if (!focusReviewId || loading) return;
    markReviewsNotified([focusReviewId]);
    const scrollTimer = setTimeout(() => {
      document
        .getElementById(`review-${focusReviewId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightId(focusReviewId);
    }, 300);
    const clearTimer = setTimeout(() => setHighlightId(null), 3300);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
  }, [focusReviewId, loading]);

  // ── "Amen" ────────────────────────────────────
  const handleAmen = useCallback(
    async (reviewId: string) => {
      setAmenBusy(reviewId);
      try {
        const updated = await apiFetch<ReviewResponse>(`/api/me/reviews/${reviewId}/acknowledge`, {
          method: "POST",
        });
        setReviews((rs) => rs.map((r) => (r.id === reviewId ? updated : r)));
        markReviewsNotified([reviewId]);
      } catch {
        toast.error(t("history.amen_failed"));
      }
      setAmenBusy(null);
    },
    [t]
  );

  if (loading) return <FatherSkeleton />;

  return (
    <div className="space-y-6 pb-4">
      <h1 className="font-ethiopic text-2xl font-bold">{t("father.title")}</h1>

      {/* ── Father ────────────────────────────── */}
      {priest && (
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <Avatar
              src={priest.profilePictureUrl}
              name={priest.spiritualName}
              sizeClasses="w-16 h-16"
              textClasses="text-2xl"
              zoomable
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-ethiopic text-lg font-bold leading-snug text-primary">
                {priest.spiritualName}
              </p>
              <p className="text-sm text-muted-foreground">{t("priest.god_father")}</p>
              <PresenceIndicator isOnline={priest.isOnline} lastSeenAt={priest.lastSeenAt} />
            </div>
            {priest.phoneNumber && (
              <Button asChild variant="success" size="touch" className="shrink-0 rounded-full">
                <a href={`tel:${priest.phoneNumber}`}>
                  <Phone />
                  {t("father.call")}
                </a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Father's comments ─────────────────── */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-bold">
          <MessageSquare className="h-5 w-5 text-primary" />
          {t("history.father_comments")}
        </h2>

        {failed ? (
          <p className="text-sm text-muted-foreground">{t("common.load_failed")}</p>
        ) : reviews.length === 0 ? (
          <Card className="shadow-none">
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              {t("father.no_comments")}
            </CardContent>
          </Card>
        ) : (
          reviews.map((review) => {
            const daysLeft = getDaysRemaining(review.expiresAt);
            const expiry = getExpiryStyle(daysLeft);
            return (
              <Card
                key={review.id}
                id={`review-${review.id}`}
                className={cn(
                  "border-l-4 transition-shadow duration-500",
                  expiry.border,
                  highlightId === review.id && "shadow-lg ring-2 ring-ring"
                )}
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="secondary">
                      {t("father.week").replace("{week}", String(review.weekNumber))}
                    </Badge>
                    <span
                      className={cn(
                        "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                        expiry.badge
                      )}
                    >
                      <Clock className="h-3 w-3" />
                      {daysLeft} {t("priest.days_remaining")}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap text-sm">{review.content}</p>

                  {/* flex-wrap: on a narrow phone the Amen badge drops to its own
                      line instead of squeezing the date onto two lines */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatReviewDate(review.createdAt)}
                    </span>
                    {review.acknowledgedAt ? (
                      <Badge variant="success" className="gap-1 whitespace-nowrap rounded-full font-medium">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("history.amen")} · {formatReviewDate(review.acknowledgedAt)}
                      </Badge>
                    ) : (
                      <Button
                        variant="success"
                        size="sm"
                        className="rounded-full font-ethiopic"
                        disabled={amenBusy === review.id}
                        onClick={() => handleAmen(review.id)}
                      >
                        <Cross strokeWidth={2.25} />
                        {t("history.amen")}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </section>

      {/* ── Coming in later phases ────────────── */}
      <ComingSoon
        icon={CalendarClock}
        title={t("father.appointments_title")}
        description={t("father.appointments_soon")}
      />
      <ComingSoon icon={Siren} title={t("father.urgent_title")} description={t("father.urgent_soon")} />
    </div>
  );
}
