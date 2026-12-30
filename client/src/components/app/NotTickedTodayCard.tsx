"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Check, ChevronRight, Sunrise } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import type { UserSummary } from "@/lib/types";

/**
 * Father's dashboard: active god children with nothing ticked on their own
 * today (the server works out each child's date in their time zone), and a
 * Nudge button that sends them one reminder, once a day.
 */
export function NotTickedTodayCard() {
  const { t } = useLocale();
  const [children, setChildren] = useState<UserSummary[] | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<UserSummary[]>("/api/users?page=1&pageSize=50&isActive=true&notTickedToday=true")
      // Only rows the server worked out "today" for (an older API ignores the filter)
      .then((data) => !cancelled && setChildren(data.filter((c) => c.todayToggles === 0)))
      .catch(() => !cancelled && setChildren([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const markNudged = (id: string) =>
    setChildren((list) => list?.map((c) => (c.id === id ? { ...c, nudgedToday: true } : c)) ?? null);

  const nudge = async (child: UserSummary) => {
    setSending(child.id);
    try {
      await apiFetch(`/api/users/${child.id}/nudge`, { method: "POST" });
      markNudged(child.id);
      toast.success(t("priest.nudge_sent").replace("{name}", child.formalName));
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        markNudged(child.id);
        toast.info(t("priest.nudge_already").replace("{name}", child.formalName));
      } else {
        toast.error(t("priest.nudge_failed"));
      }
    } finally {
      setSending(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sunrise className="h-5 w-5 text-primary" />
          {t("priest.not_ticked_title")}
          {children && children.length > 0 && (
            <Badge variant="secondary" className="rounded-full">
              {children.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {children === null ? (
          <>
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
          </>
        ) : children.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("priest.not_ticked_empty")}</p>
        ) : (
          children.map((child) => (
            <div key={child.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <Link href={`/users/${child.id}`} className="group flex min-w-0 items-center gap-1">
                <div className="min-w-0">
                  <p className="break-words font-medium leading-snug group-hover:text-primary">{child.formalName}</p>
                  <p className="break-words font-ethiopic text-sm text-muted-foreground">{child.spiritualName}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
              <Button
                size="sm"
                variant={child.nudgedToday ? "ghost" : "outline"}
                className="shrink-0"
                disabled={child.nudgedToday || sending === child.id}
                onClick={() => void nudge(child)}
              >
                {child.nudgedToday ? <Check /> : <BellRing />}
                {child.nudgedToday ? t("priest.nudged") : t("priest.nudge")}
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
