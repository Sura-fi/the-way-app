"use client";

import { useState, useEffect, Fragment } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { PresenceIndicator, PresenceChange } from "@/components/app/PresenceIndicator";
import { Users } from "lucide-react";
import type { UserSummary } from "@/lib/types";

// The god-children list, moved here from the dashboard in v2.
// Restyled with shadcn in Phase 9.
export default function ChildrenPage() {
  const { t } = useLocale();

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
      <h1 className="text-2xl font-bold text-umber-deep flex items-center gap-2">
        <Users className="w-6 h-6" />
        {t("priest.god_children")}
      </h1>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder={t("priest.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field flex-1 min-w-[12rem]"
        />
        <div className="flex items-center gap-1 bg-parchment-dark/10 rounded-lg p-0.5 shrink-0">
          {(["all", "active", "inactive", "notTicked"] as const).map((opt) => (
            <button
              key={opt}
              onClick={() => setStatusFilter(opt)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                statusFilter === opt
                  ? "bg-white text-umber-deep shadow-sm"
                  : "text-umber-soft hover:text-umber-deep"
              }`}
            >
              {opt === "all"
                ? t("priest.filter_all")
                : opt === "active"
                  ? t("priest.active")
                  : opt === "inactive"
                    ? t("priest.inactive")
                    : t("priest.not_ticked_title")}
            </button>
          ))}
        </div>
      </div>

      {/* User Table */}
      {isLoadingUsers ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-14 bg-parchment rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="sacred-card text-center text-umber-soft py-8">
          {search
            ? `${t("priest.no_users_search")} "${search}"`
            : t("priest.no_users")}
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((user, index) => (
            <Fragment key={user.id}>
              {index === 0 && user.currentDayInWeek === 7 && (
                <div className="text-xs font-bold text-warm-red uppercase tracking-wider pb-1">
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
                  className={`sacred-card flex items-center justify-between group transition-all ${
                    !user.isActive ? "opacity-50 border-parchment-dark/20" : ""
                  }`}
                >
                  <div>
                    <p className="font-medium text-umber-deep group-hover:text-gold-muted transition-colors flex items-center gap-2">
                      {user.formalName}
                      {user.currentDayInWeek >= 5 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-sm font-bold ${user.currentDayInWeek === 7 ? 'bg-warm-red/20 text-warm-red animate-pulse' : 'bg-gold-muted/20 text-gold-muted'}`}
                          title={user.currentDayInWeek === 7
                            ? t("priest.day7_summary_ready")
                            : t("priest.day7_summary_soon")}
                        >
                          Day {user.currentDayInWeek}
                          {user.currentDayInWeek === 7 && " · ✦"}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-umber-soft font-ethiopic">
                      {user.spiritualName}
                    </p>
                    <PresenceIndicator
                      isOnline={user.isOnline}
                      lastSeenAt={user.lastSeenAt}
                      className="mt-1"
                    />
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border ${
                        user.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                      {user.isActive ? t("priest.active") : t("priest.inactive")}
                    </span>
                    {user.isActive && typeof user.todayToggles === "number" && (
                      <p
                        className={`text-xs mt-1 font-semibold ${
                          user.todayToggles === 0
                            ? "text-gold-muted"
                            : user.todayToggles === 5
                              ? "text-sage"
                              : "text-umber-soft"
                        }`}
                      >
                        {t("priest.today_count").replace("{count}", String(user.todayToggles))}
                      </p>
                    )}
                    <p className="text-xs text-umber-soft mt-1" title={t("bible.title")}>
                      📖 {user.biblePercent ?? 0}%
                    </p>
                    <p className="text-xs text-umber-soft mt-1">
                      W{user.currentWeekNumber} • {t("priest.joined")}{" "}
                      {new Date(user.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </Link>
              </motion.div>
            </Fragment>
          ))}

          {/* Pagination Controls */}
          <div className="flex items-center justify-between mt-6 px-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="text-sm font-medium text-umber-soft hover:text-umber-deep disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              ← Previous
            </button>
            <span className="text-xs font-bold text-umber-soft">
              Page {page}
            </span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={users.length < pageSize}
              className="text-sm font-medium text-umber-soft hover:text-umber-deep disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
