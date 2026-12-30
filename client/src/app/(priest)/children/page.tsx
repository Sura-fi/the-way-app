"use client";

import { useState, useEffect, Fragment } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { PresenceIndicator, PresenceChange } from "@/components/app/PresenceIndicator";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { UserSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

// The god-children list, moved here from the dashboard in v2.
// Restyled with shadcn in Phase 9.
export default function ChildrenPage() {
  const { t, locale } = useLocale();

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "notTicked">("all");
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // ── Fetch users ───────────────────────────────
  useEffect(() => {
    async function fetchUsers() {
      setIsLoadingUsers(true);
      try {
        const statusParam =
          statusFilter === "notTicked"
            ? "&isActive=true&notTickedToday=true"
            : statusFilter !== "all"
              ? `&isActive=${statusFilter === "active"}`
              : "";
        const data = await apiFetch<UserSummary[]>(
          `/api/users?search=${encodeURIComponent(search)}&page=${page}&pageSize=${pageSize}${statusParam}`
        );
        // Sort: Day 7 first (needs review), then Day 5-6, then rest (alphabetical within groups)
        const sorted = [...data].sort((a, b) => {
          const pa = a.currentDayInWeek === 7 ? 0 : a.currentDayInWeek >= 5 ? 1 : 2;
          const pb = b.currentDayInWeek === 7 ? 0 : b.currentDayInWeek >= 5 ? 1 : 2;
          return pa !== pb ? pa - pb : a.formalName.localeCompare(b.formalName);
        });
        setUsers(sorted);
      } catch {
        // Handle error silently
      }
      setIsLoadingUsers(false);
    }

    // Debounce: wait 300ms after user stops typing or filter changes
    const timer = setTimeout(fetchUsers, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter, page]);

  // Reset to page 1 if search or filter changes
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  // Live online / last-seen updates
  useHubEvent<PresenceChange>("PresenceChanged", (p) => {
    setUsers((us) =>
      us.map((u) =>
        u.id === p.userId ? { ...u, isOnline: p.isOnline, lastSeenAt: p.lastSeenAt } : u
      )
    );
  });

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Users className="w-6 h-6" />
        {t("priest.god_children")}
      </h1>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[12rem]">
          <Label htmlFor="children-search" className="sr-only">
            {t("priest.search")}
          </Label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="children-search"
            type="text"
            placeholder={t("priest.search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 bg-card pl-9"
          />
        </div>
        {/* The filter is a row of tabs: same states as before, one tap each */}
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
          className="max-w-full shrink-0"
        >
          <TabsList className="h-11 max-w-full justify-start overflow-x-auto">
            {(["all", "active", "inactive", "notTicked"] as const).map((opt) => (
              <TabsTrigger key={opt} value={opt} className="h-full px-2.5 text-xs font-bold sm:px-3">
                {opt === "all"
                  ? t("priest.filter_all")
                  : opt === "active"
                    ? t("priest.active")
                    : opt === "inactive"
                      ? t("priest.inactive")
                      : t("priest.not_ticked_title")}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* User Table */}
      {isLoadingUsers ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <Card className="shadow-none">
          <CardContent className="p-8 text-center text-muted-foreground">
            {search
              ? `${t("priest.no_users_search")} "${search}"`
              : t("priest.no_users")}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {users.map((user, index) => (
            <Fragment key={user.id}>
              {index === 0 && user.currentDayInWeek === 7 && (
                <div className="text-xs font-bold text-destructive uppercase tracking-wider pb-1">
                  {t("priest.needs_review_section")}
                </div>
              )}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  href={`/users/${user.id}`}
                  className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Card
                    className={cn(
                      "shadow-sm transition-shadow duration-200 hover:shadow-md",
                      !user.isActive && "opacity-50 border-border/20"
                    )}
                  >
                    {/* One under the other on a phone, side by side from 640px up */}
                    <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium group-hover:text-primary transition-colors flex flex-wrap items-center gap-x-2 gap-y-1">
                          {user.formalName}
                          {user.currentDayInWeek >= 5 && (
                            <span
                              className={cn(
                                "shrink-0 whitespace-nowrap text-[11px] px-1.5 py-0.5 rounded-sm font-bold",
                                user.currentDayInWeek === 7
                                  ? "bg-destructive/20 text-destructive animate-pulse"
                                  : "bg-primary/20 text-foreground"
                              )}
                              title={user.currentDayInWeek === 7
                                ? t("priest.day7_summary_ready")
                                : t("priest.day7_summary_soon")}
                            >
                              {t("priest.day_n").replace("{day}", String(user.currentDayInWeek))}
                              {user.currentDayInWeek === 7 && " · ✦"}
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground font-ethiopic">
                          {user.spiritualName}
                        </p>
                        <PresenceIndicator
                          isOnline={user.isOnline}
                          lastSeenAt={user.lastSeenAt}
                          className="mt-1"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:block sm:shrink-0 sm:text-right">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border",
                            user.isActive
                              ? "bg-success/10 text-success border-success/20"
                              : "bg-destructive/10 text-destructive border-destructive/20"
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", user.isActive ? "bg-success animate-pulse" : "bg-destructive")} />
                          {user.isActive ? t("priest.active") : t("priest.inactive")}
                        </span>
                        {user.isActive && typeof user.todayToggles === "number" && (
                          <p
                            className={cn(
                              "text-xs sm:mt-1 font-semibold",
                              user.todayToggles === 5 ? "text-success" : "text-foreground"
                            )}
                          >
                            {t("priest.today_count").replace("{count}", String(user.todayToggles))}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground sm:mt-1" title={t("bible.title")}>
                          📖 {user.biblePercent ?? 0}%
                        </p>
                        <p className="text-xs text-muted-foreground sm:mt-1">
                          {t("priest.week_short").replace("{week}", String(user.currentWeekNumber))} • {t("priest.joined")}{" "}
                          {new Date(user.createdAt).toLocaleDateString(locale === "am" ? "am-ET" : "en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            </Fragment>
          ))}

          {/* Pagination Controls */}
          <div className="flex items-center justify-between mt-6">
            <Button
              variant="ghost"
              size="touch"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 text-muted-foreground"
            >
              <ChevronLeft />
              {t("priest.page_prev")}
            </Button>
            <span className="text-xs font-bold text-muted-foreground">
              {t("priest.page_n").replace("{page}", String(page))}
            </span>
            <Button
              variant="ghost"
              size="touch"
              onClick={() => setPage(p => p + 1)}
              disabled={users.length < pageSize}
              className="px-3 text-muted-foreground"
            >
              {t("priest.page_next")}
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
