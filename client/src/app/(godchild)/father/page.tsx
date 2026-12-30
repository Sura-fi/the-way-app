"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Cross, MessageSquare, Phone, Reply } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { Avatar } from "@/components/app/Avatar";
import { AppointmentsSection } from "@/components/app/appointments/AppointmentsSection";
import { PresenceIndicator, type PresenceChange } from "@/components/app/PresenceIndicator";
import { ReplyBubble, ReplyForm } from "@/components/app/ReviewReply";
import { UrgentSection } from "@/components/app/urgent/UrgentSection";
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
  const searchParams = useSearchParams();
  const focusReviewId = searchParams.get("review");
  // ?urgent=<id> comes from an urgent message's notification
  const focusUrgentId = searchParams.get("urgent");
  // ?appt=<id> comes from an appointment's notification
  const focusAppointmentId = searchParams.get("appt");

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

  // ── Replace one comment with the server's newer copy ──
  const updateReview = useCallback((updated: ReviewResponse) => {
    setReviews((rs) => rs.map((r) => (r.id === updated.id ? updated : r)));
    markReviewsNotified([updated.id]); // answered: the pop-up shouldn't come back
  }, []);

  // ── Reload all comments (e.g. after "already replied" from another phone) ──
  const reloadReviews = useCallback(() => {
    apiFetch<ReviewResponse[]>("/api/me/reviews")
      .then(setReviews)
      .catch(() => {});
  }, []);

  // ── "Amen" ────────────────────────────────────
  const handleAmen = useCallback(
    async (reviewId: string) => {
      setAmenBusy(reviewId);
      try {
        const updated = await apiFetch<ReviewResponse>(`/api/me/reviews/${reviewId}/acknowledge`, {
          method: "POST",
        });
        updateReview(updated);
      } catch {
        toast.error(t("history.amen_failed"));
      }
      setAmenBusy(null);
    },
    [t, updateReview]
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
          reviews.map((review) => (
            <CommentCard
              key={review.id}
              review={review}
              highlighted={highlightId === review.id}
              amenBusy={amenBusy === review.id}
              onAmen={() => handleAmen(review.id)}
              onUpdated={updateReview}
              onAlreadyReplied={reloadReviews}
            />
          ))
        )}
      </section>

      {/* ── Urgent messages ───────────────────── */}
      <UrgentSection highlightId={focusUrgentId} />

      {/* ── Appointments ──────────────────────── */}
      <AppointmentsSection highlightId={focusAppointmentId} />
    </div>
  );
}

// ── One comment from Father: Amen, and one short reply ──
function CommentCard({
  review,
  highlighted,
  amenBusy,
  onAmen,
  onUpdated,
  onAlreadyReplied,
}: {
  review: ReviewResponse;
  highlighted: boolean;
  amenBusy: boolean;
  onAmen: () => void;
  onUpdated: (updated: ReviewResponse) => void;
  onAlreadyReplied: () => void;
}) {
  const { t, locale } = useLocale();
  const [replying, setReplying] = useState(false);
  const daysLeft = getDaysRemaining(review.expiresAt);
  const expiry = getExpiryStyle(daysLeft);

  return (
    <Card
      id={`review-${review.id}`}
      className={cn(
        "border-l-4 transition-shadow duration-500",
        expiry.border,
        highlighted && "shadow-lg ring-2 ring-ring"
      )}
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <Badge variant="secondary">{t("father.week").replace("{week}", String(review.weekNumber))}</Badge>
          <span
            className={cn("flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px]", expiry.badge)}
          >
            <Clock className="h-3 w-3" />
            {daysLeft} {t("priest.days_remaining")}
          </span>
        </div>

        <p className="whitespace-pre-wrap text-sm">{review.content}</p>

        {/* flex-wrap: on a narrow phone the buttons drop to their own line
            instead of squeezing the date onto two lines */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatReviewDate(review.createdAt, locale)}
          </span>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {!review.reply && !replying && (
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setReplying(true)}>
                <Reply />
                {t("father.reply")}
              </Button>
            )}
            {review.acknowledgedAt ? (
              <Badge variant="success" className="gap-1 whitespace-nowrap rounded-full font-medium">
                <CheckCircle2 className="h-3 w-3" />
                {t("history.amen")} · {formatReviewDate(review.acknowledgedAt, locale)}
              </Badge>
            ) : (
              <Button
                variant="success"
                size="sm"
                className="rounded-full font-ethiopic"
                disabled={amenBusy}
                onClick={onAmen}
              >
                <Cross strokeWidth={2.25} />
                {t("history.amen")}
              </Button>
            )}
          </div>
        </div>

        {review.reply ? (
          <ReplyBubble label={t("father.your_reply")} reply={review.reply} repliedAt={review.repliedAt} />
        ) : (
          replying && (
            <ReplyForm
              reviewId={review.id}
              onSent={(updated) => {
                setReplying(false);
                onUpdated(updated);
              }}
              onCancel={() => setReplying(false)}
              onAlreadyReplied={() => {
                setReplying(false);
                onAlreadyReplied();
              }}
            />
          )
        )}
      </CardContent>
    </Card>
  );
}
