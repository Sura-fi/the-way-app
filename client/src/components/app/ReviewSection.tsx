"use client";

import { useState, useEffect, FormEvent } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { apiFetch } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { useConfirm } from "@/components/app/ConfirmDialog";
import { ReplyBubble } from "@/components/app/ReviewReply";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  ReviewResponse,
  ReviewAcknowledged,
  ReviewReplied,
  getDaysRemaining,
  getExpiryStyle,
  formatReviewDate,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { Trash2, MessageSquare, Calendar, Clock, CheckCircle2 } from "lucide-react";

export default function ReviewSection({ userId }: { userId: string }) {
  const { t, locale } = useLocale();
  const { confirm, confirmDialog } = useConfirm();
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [newReview, setNewReview] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchReviews() {
      try {
        const data = await apiFetch<ReviewResponse[]>(`/api/users/${userId}/reviews`);
        setReviews(data);
      } catch {
        // silently fail or show error
      }
      setIsLoading(false);
    }
    fetchReviews();
  }, [userId]);

  // Live "Amen" from the God Child
  useHubEvent<ReviewAcknowledged>("ReviewAcknowledged", (ack) => {
    if (ack.godChildId !== userId) return;
    setReviews((rs) =>
      rs.map((r) => (r.id === ack.reviewId ? { ...r, acknowledgedAt: ack.acknowledgedAt } : r))
    );
  });

  // Live reply from the God Child
  useHubEvent<ReviewReplied>("ReviewReplied", (ev) => {
    if (ev.godChildId !== userId) return;
    setReviews((rs) =>
      rs.map((r) => (r.id === ev.reviewId ? { ...r, reply: ev.reply, repliedAt: ev.repliedAt } : r))
    );
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newReview.trim()) return;
    setIsSubmitting(true);
    setError("");

    try {
      const created = await apiFetch<ReviewResponse>(`/api/users/${userId}/reviews`, {
        method: "POST",
        body: JSON.stringify({ content: newReview.trim() })
      });
      setReviews([created, ...reviews]);
      setNewReview("");
    } catch (e) {
      setError(errorText(e, t, "priest.review_submit_failed"));
    }
    setIsSubmitting(false);
  };

  const handleDelete = async (reviewId: string) => {
    if (!(await confirm({ title: t("priest.confirm_delete_review"), destructive: true }))) return;
    try {
      await apiFetch(`/api/users/${userId}/reviews/${reviewId}`, { method: "DELETE" });
      // Functional update: an Amen or reply may have arrived while the dialog was open
      setReviews((rs) => rs.filter(r => r.id !== reviewId));
    } catch (e) {
      toast.error(errorText(e, t, "priest.review_delete_failed"));
    }
  };

  if (isLoading) {
    return <Skeleton className="h-32 rounded-xl mt-6" />;
  }

  return (
    <div className="space-y-6 mt-8">
      {/* Section Header with count */}
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <MessageSquare className="w-5 h-5" />
        {t("priest.reviews")}
        {reviews.length > 0 && (
          <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/15 text-foreground">
            {reviews.length}
          </span>
        )}
      </h2>

      {/* Review Form */}
      <Card className="border-l-4 border-l-primary">
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <Label htmlFor="new-review">{t("priest.write_review")}</Label>
            <Textarea
              id="new-review"
              value={newReview}
              onChange={(e) => setNewReview(e.target.value)}
              placeholder={t("priest.review_placeholder")}
              rows={3}
              maxLength={1000}
              className="resize-none"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground tabular-nums">{newReview.length}/1000</span>
              <Button
                type="submit"
                size="touch"
                disabled={isSubmitting || !newReview.trim()}
              >
                {isSubmitting ? t("priest.publishing") : t("priest.submit_review")}
              </Button>
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
          </form>
        </CardContent>
      </Card>

      {/* Divider between form and list */}
      {reviews.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-border/30" />
          <span className="text-xs text-muted-foreground uppercase tracking-wider">
            {t("priest.reviews")}
          </span>
          <div className="flex-1 h-px bg-border/30" />
        </div>
      )}

      {/* Review List */}
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="text-center text-muted-foreground py-4 text-sm">
            {t("priest.no_reviews")}
          </div>
        ) : (
          reviews.map(review => {
            const daysLeft = getDaysRemaining(review.expiresAt);
            const expiryStyle = getExpiryStyle(daysLeft);

            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={review.id}
              >
                <Card className={cn("relative group border-l-4", expiryStyle.border)}>
                  <CardContent className="space-y-3 p-5">
                    {/* Header: priest name + actions */}
                    <div className="flex justify-between items-start gap-2">
                      <p className="text-sm font-medium">
                        {review.priestName}
                      </p>
                      <div className="flex items-center gap-1">
                        {/* Expiry badge */}
                        <span className={cn("text-xs px-2.5 py-1 rounded-full flex items-center gap-1", expiryStyle.badge)}>
                          <Clock className="w-3 h-3" />
                          {daysLeft} {t("priest.days_remaining")}
                        </span>
                        {/* Delete button: always shown on touch screens (no hover there),
                            on hover / keyboard focus with a mouse */}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(review.id)}
                          className="-my-1 -mr-2 text-destructive hover:bg-destructive/10 hover:text-destructive transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100"
                          title={t("priest.delete_review")}
                          aria-label={t("priest.delete_review")}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>

                    {/* Review content */}
                    <p className="text-sm whitespace-pre-wrap">
                      {review.content}
                    </p>

                    {/* The God Child's one reply */}
                    {review.reply && (
                      <ReplyBubble
                        label={t("priest.review_reply")}
                        reply={review.reply}
                        repliedAt={review.repliedAt}
                      />
                    )}

                    {/* Footer: created date + God Child's response */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        <span>
                          {t("priest.review_created")}: {formatReviewDate(review.createdAt, locale)}
                        </span>
                      </div>
                      {review.acknowledgedAt ? (
                        <Badge variant="success" className="gap-1 rounded-full px-2.5 py-1 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          {t("priest.review_amen")} · {formatReviewDate(review.acknowledgedAt, locale)}
                        </Badge>
                      ) : review.reply ? (
                        <Badge variant="outline" className="gap-1 rounded-full border-transparent bg-primary/10 px-2.5 py-1 font-medium text-muted-foreground">
                          <MessageSquare className="w-3 h-3" />
                          {t("priest.review_replied")}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground italic">
                          {t("priest.review_no_response")}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>

      {confirmDialog}
    </div>
  );
}
