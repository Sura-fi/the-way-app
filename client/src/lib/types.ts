// ── Shapes returned by the API (mirror the server DTOs) ──
import type { ActivitySelections } from "@/lib/activities";
import type { ReviewResponse } from "@/lib/reviews";

/** Server: ChecklistResponse — one day's log. */
export interface ChecklistResponse extends ActivitySelections {
  id: string;
  logDate: string; // "YYYY-MM-DD"
  updatedAt: string;
}

/** A saved day as shown in history/detail screens. */
export type DailyLog = ChecklistResponse;

/** Server: GET /api/me/priest — the god child's Father. */
export interface PriestInfo {
  id: string;
  formalName: string;
  spiritualName: string;
  phoneNumber: string;
  profilePictureUrl?: string | null;
  isOnline: boolean;
  lastSeenAt: string | null;
}

/** Server: GET /api/users — one god child in the priest's list. */
export interface UserSummary {
  id: string;
  formalName: string;
  spiritualName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  currentDayInWeek: number;
  currentWeekNumber: number;
  biblePercent: number; // yearly Bible plan, 0–100
  isOnline: boolean;
  lastSeenAt: string | null;
  todayToggles: number; // 0–5 activities ticked on the child's own today
  nudgedToday: boolean; // Father already sent a reminder today
}

/** Server: WeekSummary */
export interface WeekSummary {
  daysWithActivity: number;
  totalActivities: number;
  completionRate: number;
  strongestAreas: string[];
  weakestAreas: string[];
}

/** Server: WeekHistoryItem — one row of the weeks list. */
export interface WeekHistoryItem {
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  isCurrentWeek: boolean;
  isComplete: boolean;
  daysWithActivity: number;
  completionRate: number;
  reviewCount: number;
}

/** Server: WeekLogsResponse — one week in detail (always 7 slots, null = no log). */
export interface WeekLogsResponse {
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  isCurrentWeek: boolean;
  isComplete: boolean;
  logs: (DailyLog | null)[];
  summary: WeekSummary;
  hasReview: boolean;
  reviews: ReviewResponse[];
}
