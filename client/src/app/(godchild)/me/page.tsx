"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { db } from "@/lib/db";
import { apiFetch } from "@/lib/api";
import { Flame, BookOpen, CalendarCheck, CalendarDays, Phone, Edit3, Check, X, CloudOff, History, ChevronRight, Bell, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { LocalDailyLog } from "@/lib/db";
import NoteSection from "@/components/app/NoteSection";
import { AvatarUploader } from "@/components/app/AvatarUploader";
import { StatSheet, type StatKey } from "@/components/app/StatSheet";
import en from "@/locales/en.json";
import am from "@/locales/am.json";
import { PHONE_REGEX } from "@/lib/validation";
import { toLocalYmd } from "@/lib/dates";

type ProfileStats = Record<StatKey, number>;

// Server stats response (source of truth).
interface MyStatsResponse {
  totalDays: number; // of the last 90
  thisMonthDays: number;
  currentStreak: number;
}

// A day counts only if at least one of the 5 activities was logged
// (matches the server definition so online/offline numbers agree).
function dayHasActivity(log: LocalDailyLog): boolean {
  return [
    log.prayer,
    log.bibleReading,
    log.spiritualBooks,
    log.goodDeeds,
    log.avoidingEvil,
  ].some((arr) => Array.isArray(arr) && arr.length > 0);
}

// Days in a row up to today. Not ticked anything yet today? Then up to
// yesterday, like the server: the day isn't over.
function calcStreak(activeDates: Set<string>): number {
  const day = new Date();
  if (!activeDates.has(toLocalYmd(day))) day.setDate(day.getDate() - 1);

  let streak = 0;
  while (activeDates.has(toLocalYmd(day))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

/** The first of the 90 days ending today. */
function first90(): string {
  const day = new Date();
  day.setDate(day.getDate() - 89);
  return toLocalYmd(day);
}

const STATS: { key: StatKey; icon: LucideIcon }[] = [
  { key: "last_90", icon: CalendarDays },
  { key: "this_month", icon: CalendarCheck },
  { key: "streak", icon: Flame },
];

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { t, locale } = useLocale();
  const { isOnline } = useOnline();
  const [stats, setStats] = useState<ProfileStats>({
    last_90: 0,
    this_month: 0,
    streak: 0,
  });
  const [stat, setStat] = useState<StatKey>("last_90"); // the number the sheet explains
  const [statOpen, setStatOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  const LOCALE_DATA = { en, am } as const;
  const l = LOCALE_DATA[locale as keyof typeof LOCALE_DATA] || en;
  const scripture = l.notes.godchild_scripture;

  useEffect(() => {
    async function loadStats() {
      setLoading(true);

      const now = new Date();
      const today = toLocalYmd(now);

      try {
        // Server is the source of truth — survives the offline-cache clear.
        const s = await apiFetch<MyStatsResponse>(`/api/me/stats?date=${today}`);
        setStats({
          last_90: s.totalDays,
          this_month: s.thisMonthDays,
          streak: s.currentStreak,
        });
      } catch {
        // Offline / server unreachable — fall back to local Dexie, using the
        // SAME "day has activity" definition so the numbers don't jump.
        const allLogs = await db.dailyLogs.toArray();
        const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
        const active = allLogs.filter(dayHasActivity).map((l) => l.logDate);
        const since = first90();

        setStats({
          last_90: active.filter((d) => d >= since && d <= today).length,
          this_month: active.filter((d) => d >= monthStart && d <= today).length,
          streak: calcStreak(new Set(active)),
        });
      } finally {
        setLoading(false);
      }
    }

    loadStats();
    // Re-fetch when connectivity returns so local-fallback numbers get
    // replaced by the accurate server numbers.
  }, [isOnline]);

  const handleEditPhone = () => {
    setPhoneDraft(user?.phoneNumber || "");
    setPhoneError("");
    setEditingPhone(true);
  };

  const handleCancelPhone = () => {
    setEditingPhone(false);
    setPhoneError("");
  };

  const handleSavePhone = async () => {
    const trimmed = phoneDraft.trim();
    if (trimmed && !PHONE_REGEX.test(trimmed)) {
      setPhoneError(t("profile.phone_invalid"));
      return;
    }
    setSavingPhone(true);
    try {
      await updateProfile({ phoneNumber: trimmed });
      setEditingPhone(false);
      setPhoneError("");
    } catch {
      setPhoneError(t("profile.save_failed"));
    }
    setSavingPhone(false);
  };

  const scriptureCard = (
    <Card className="bg-gradient-to-br from-success/5 to-secondary">
      <CardContent className="flex items-start gap-3 p-5">
        <BookOpen className="w-5 h-5 text-primary mt-0.5 shrink-0" />
        <div className="space-y-2">
          <h3 className="text-sm font-bold">
            {scripture.title}
          </h3>
          <p className="text-sm text-muted-foreground/70 italic leading-relaxed">
            {scripture.intro}
          </p>
          <ul className="space-y-1">
            {scripture.works.map((work: string, i: number) => (
              <li key={i} className="text-sm flex items-start gap-2">
                <span className="text-primary mt-0.5">✦</span>
                {work}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground font-medium">
            — {scripture.reference}
          </p>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Profile header */}
      <Card>
        <CardContent className="space-y-4 px-5 py-8 text-center">
          <div className="flex justify-center">
            <AvatarUploader
              src={user?.profilePictureUrl}
              name={user?.spiritualName}
              onChange={(dataUrl) => updateProfile({ profilePicture: dataUrl })}
              sizeClasses="w-28 h-28"
              textClasses="text-4xl"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-ethiopic">
              {user?.spiritualName}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">{user?.formalName}</p>
          </div>
          <Badge variant="success" className="rounded-full px-4 py-1 font-medium">
            {t("me.role_godchild")}
          </Badge>
        </CardContent>
      </Card>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-3">
            {STATS.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStat(key);
                  setStatOpen(true);
                }}
                aria-haspopup="dialog"
                className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="space-y-1 px-2 py-4 text-center">
                    <Icon className="mx-auto h-5 w-5 text-primary" />
                    <p className="text-2xl font-bold tabular-nums">{stats[key]}</p>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{t(`profile.${key}`)}</p>
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground">{t("profile.tap_hint")}</p>
        </div>
      )}

      <StatSheet
        open={statOpen}
        stat={stat}
        value={stats[stat]}
        since={first90()}
        onClose={() => setStatOpen(false)}
      />

      {/* Offline notice — stats fall back to local data when offline */}
      {!loading && !isOnline && (
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/70">
          <CloudOff className="w-3.5 h-3.5" />
          <span>{t("today.offline_data")}</span>
        </div>
      )}

      {/* Weekly history (moved here from its own tab) */}
      <Link href="/me/history" className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <History className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-ethiopic font-bold leading-snug">{t("me.history_title")}</p>
              <p className="text-sm text-muted-foreground">{t("me.history_desc")}</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      {/* Notifications (Phase 5) */}
      <Link href="/me/settings" className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
        <Card className="transition-shadow hover:shadow-md">
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Bell className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-ethiopic font-bold leading-snug">{t("notify.title")}</p>
              <p className="text-sm text-muted-foreground">{t("notify.desc")}</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      {/* Phone Number */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Phone className="w-4 h-4 shrink-0 text-primary" />
              {editingPhone ? (
                <div className="flex-1">
                  <Label htmlFor="me-phone" className="sr-only">
                    {t("auth.phone")}
                  </Label>
                  <Input
                    id="me-phone"
                    type="tel"
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder={t("auth.phone_placeholder")}
                    aria-invalid={!!phoneError}
                    className="h-11 bg-card"
                    autoFocus
                  />
                  {phoneError && (
                    <p className="text-xs text-destructive mt-1">{phoneError}</p>
                  )}
                </div>
              ) : (
                <span className="text-sm">
                  {user?.phoneNumber || t("profile.no_phone")}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {editingPhone ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleSavePhone}
                    disabled={savingPhone}
                    aria-label={t("profile.save")}
                    className="h-11 w-11 text-success hover:bg-success/10 hover:text-success"
                  >
                    <Check />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleCancelPhone}
                    aria-label={t("common.cancel")}
                    className="h-11 w-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X />
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleEditPhone}
                  aria-label={t("profile.edit")}
                  className="h-11 w-11 text-muted-foreground"
                >
                  <Edit3 />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notes Section */}
      <NoteSection scriptureCard={scriptureCard} />
    </div>
  );
}
