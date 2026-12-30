// Shared types + helpers for priest comments ("reviews"),
// used by the priest's ReviewSection and the God Child's History / pop-up.

export interface ReviewResponse {
  id: string;
  content: string;
  createdAt: string;
  expiresAt: string;
  acknowledgedAt: string | null;
  reply: string | null; // the god child's one reply (null = none yet)
  repliedAt: string | null;
  weekNumber: number;
  priestName: string;
}

// Payload of the "ReviewAcknowledged" hub event
export interface ReviewAcknowledged {
  reviewId: string;
  godChildId: string;
  acknowledgedAt: string;
}

// Payload of the "ReviewReplied" hub event (sent to the priest)
export interface ReviewReplied {
  reviewId: string;
  godChildId: string;
  godChildName: string;
  reply: string;
  repliedAt: string;
}

// ── Reply limits ────────────────────────────────
// Same numbers as ReplyToReviewRequest on the server. The server has the final say;
// these let the app stop a too-long reply before it is sent.
export const REPLY_MAX_WORDS = 50;
export const REPLY_MAX_CHARS = 500;

/**
 * Words are separated by whitespace or by the Ethiopic word separator "፡" (U+1361).
 * This mirrors MaxWordsAttribute.CountWords on the server. Keep the two in sync,
 * or the app could allow a reply the server then rejects.
 */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/[\s\u1361]+/).filter(Boolean).length : 0;
}

export function getDaysRemaining(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - new Date().getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
}

// Color based on expiry urgency
export function getExpiryStyle(daysLeft: number) {
  if (daysLeft > 60) {
    return {
      badge: "bg-sage/10 text-sage",
      border: "border-l-sage",
    };
  } else if (daysLeft > 30) {
    return {
      badge: "bg-gold-muted/10 text-gold-muted",
      border: "border-l-gold-muted",
    };
  } else {
    return {
      badge: "bg-warm-red/10 text-warm-red",
      border: "border-l-warm-red",
    };
  }
}

export function formatReviewDate(dateStr: string, locale: string): string {
  return new Date(dateStr).toLocaleDateString(locale === "am" ? "am-ET" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// ── Pop-up bookkeeping (per device) ─────────────
// Ids of comments the God Child was already notified about,
// so the pop-up doesn't reappear after it was opened or dismissed.
const NOTIFIED_KEY = "theway_notified_reviews";

export function getNotifiedReviewIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function markReviewsNotified(ids: string[]): void {
  try {
    const all = getNotifiedReviewIds();
    ids.forEach((id) => all.add(id));
    // Keep the list small — reviews expire after 3 months anyway
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(all).slice(-200)));
  } catch {
    // Storage unavailable — worst case the pop-up shows again
  }
}
