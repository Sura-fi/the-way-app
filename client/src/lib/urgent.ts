"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { ApiError, apiFetch } from "@/lib/api";
import { clockOf, formatEthiopianTime } from "@/lib/ethiopianClock";

/** Server: UrgentMessageResponse */
export interface UrgentMessage {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  fromFather: boolean;
  content: string;
  createdAt: string;
  readAt: string | null;
}

/** Server: GET /api/urgent/quota */
export interface UrgentQuota {
  used: number;
  limit: number;
  resetsAt: string | null;
}

export const URGENT_MAX_LENGTH = 500;

/** Fired after marking a message read, so the unread badges refresh. */
export const URGENT_CHANGED_EVENT = "theway:urgent-changed";
export const announceUrgentChanged = () => window.dispatchEvent(new Event(URGENT_CHANGED_EVENT));

/** In-app notification payload (InAppChannel.cs); urgent ones have kind "urgent". */
export interface InAppNotification {
  kind: string;
  title: { am: string; en: string };
  body: { am: string; en: string };
  url: string;
  urgent: boolean;
}

/**
 * Unread urgent messages for the nav badge: fetched on load and on every page
 * change, bumped live when one arrives, refreshed after one is marked read.
 */
export function useUrgentUnread(): number {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    apiFetch<{ count: number }>("/api/urgent/unread-count")
      .then((r) => setCount(typeof r?.count === "number" ? r.count : 0))
      .catch(() => {
        // Offline or an older API: keep the last number
      });
  }, []);

  useEffect(refresh, [refresh, pathname]);
  useEffect(() => {
    window.addEventListener(URGENT_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(URGENT_CHANGED_EVENT, refresh);
  }, [refresh]);
  useHubEvent<InAppNotification>("Notification", (n) => {
    if (n.kind === "urgent") setCount((c) => c + 1);
  });

  return count;
}

/** The day, then Ethiopian time, in the reader's language: "Thu, Dec 24 · 3:41 evening". */
export function formatWhen(iso: string, locale: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(locale === "am" ? "am-ET" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${day} · ${formatEthiopianTime(clockOf(date), locale)}`;
}

/**
 * Both boxes (to me, from me), kept live: a new urgent message reloads them,
 * and "UrgentRead" turns my sent message's Sent into Seen.
 * supported = false when the API doesn't have urgent messages (older server).
 */
export function useUrgentBoxes() {
  const [inbox, setInbox] = useState<UrgentMessage[] | null>(null);
  const [sent, setSent] = useState<UrgentMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [supported, setSupported] = useState(true);

  const reload = useCallback(async () => {
    try {
      const [i, s] = await Promise.all([
        apiFetch<UrgentMessage[]>("/api/urgent/inbox"),
        apiFetch<UrgentMessage[]>("/api/urgent/sent"),
      ]);
      setInbox(i);
      setSent(s);
      setFailed(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setSupported(false);
      setFailed(true);
      setInbox((x) => x ?? []);
      setSent((x) => x ?? []);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useHubEvent<InAppNotification>("Notification", (n) => {
    if (n.kind === "urgent") void reload();
  });
  useHubEvent<{ id: string; readAt: string }>("UrgentRead", (r) => {
    setSent((list) => list?.map((m) => (m.id === r.id ? { ...m, readAt: r.readAt } : m)) ?? list);
  });

  const markRead = useCallback(async (id: string) => {
    await apiFetch(`/api/urgent/${id}/read`, { method: "POST" });
    const now = new Date().toISOString();
    setInbox((list) => list?.map((m) => (m.id === id ? { ...m, readAt: m.readAt ?? now } : m)) ?? list);
    announceUrgentChanged();
  }, []);

  const addSent = useCallback((m: UrgentMessage) => setSent((list) => [m, ...(list ?? [])]), []);

  return { inbox, sent, failed, supported, reload, markRead, addSent };
}
