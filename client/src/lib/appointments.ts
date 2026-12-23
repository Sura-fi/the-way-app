"use client";

import { useCallback, useEffect, useState } from "react";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { ApiError, apiFetch } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { formatEthiopian, toEthiopian } from "@/lib/ethiopianCalendar";
import { toLocalYmd } from "@/lib/dates";

// ── Server shapes (Models/Dtos/Appointments/AppointmentDtos.cs) ──
// Enums travel as their names ("InPerson"), times as UTC ISO strings.
export type AppointmentMode = "InPerson" | "Phone" | "Online";
export type AppointmentPurpose = "Confession" | "Counselling" | "Other";
export type AppointmentStatus = "Booked" | "Cancelled";

export const MODES: AppointmentMode[] = ["InPerson", "Phone", "Online"];
export const PURPOSES: AppointmentPurpose[] = ["Confession", "Counselling", "Other"];

export interface OpenSlot {
  id: string;
  startUtc: string;
  endUtc: string;
  mode: AppointmentMode;
  location: string | null;
}

export interface Appointment {
  id: string;
  slotId: string | null;
  priestId: string;
  priestName: string;
  godChildId: string;
  godChildName: string;
  startUtc: string;
  endUtc: string;
  mode: AppointmentMode;
  location: string | null;
  purpose: AppointmentPurpose;
  note: string | null;
  status: AppointmentStatus;
  bookedByFather: boolean;
  createdAt: string;
  cancelledAt: string | null;
  cancelledByFather: boolean;
  cancelReason: string | null;
}

export interface ScheduleSlot extends OpenSlot {
  /** The booking on this time, or null while it's open. */
  booking: Appointment | null;
}

export interface Schedule {
  slots: ScheduleSlot[];
  /** Every appointment in the range: booked or cancelled, on a slot or at a free time. */
  appointments: Appointment[];
}

/** Same limits as the server. */
export const NOTE_MAX = 200;
export const LOCATION_MAX = 200;
export const MAX_UPCOMING = 2;

// ── Times ───────────────────────────────────────
// The server stores UTC; everything here is shown in the phone's own zone,
// which is also the zone the app saves to the profile (so reminders match).

const intlLocale = (locale: string) => (locale === "am" ? "am-ET" : "en-US");

/** "9:30 AM" / "9:30 ጥዋት" */
export function formatTime(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleTimeString();
  }
}

/**
 * "9:30 – 10:00 AM": Intl's formatRange says AM/PM once when both ends share
 * it (shorter, fits one line on a phone). Older browsers get both ends in full.
 */
export function formatTimeRange(startIso: string, endIso: string, locale: string): string {
  try {
    const f = new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit" });
    if (typeof f.formatRange === "function") return f.formatRange(new Date(startIso), new Date(endIso));
  } catch {
    // fall through
  }
  return `${formatTime(startIso, locale)} – ${formatTime(endIso, locale)}`;
}

/**
 * A day's name: English "Thu, Dec 24"; Amharic the weekday with the Ethiopian
 * date "ሐሙስ፣ ታኅሣሥ 15". Takes a local "YYYY-MM-DD".
 */
export function formatDay(ymd: string, locale: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  try {
    if (locale === "am") {
      const weekday = new Intl.DateTimeFormat("am-ET", { weekday: "long" }).format(date);
      return `${weekday}፣ ${formatEthiopian(toEthiopian(ymd), "am", false)}`;
    }
    return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(date);
  } catch {
    return ymd;
  }
}

/** The other calendar's date, for a small second line: "Tahsas 15" in English, "Dec 24" in Amharic. */
export function formatOtherDay(ymd: string, locale: string): string {
  if (locale === "am") {
    const [y, m, d] = ymd.split("-").map(Number);
    try {
      return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(y, m - 1, d));
    } catch {
      return ymd;
    }
  }
  return formatEthiopian(toEthiopian(ymd), "en", false);
}

/** The phone-local "YYYY-MM-DD" an appointment or slot falls on. */
export const localYmdOf = (iso: string) => toLocalYmd(new Date(iso));

export const isUpcoming = (a: { startUtc: string }) => new Date(a.startUtc).getTime() > Date.now();

/** Groups items by their local day, keeping their order. */
export function groupByDay<T extends { startUtc: string }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = localYmdOf(item.startUtc);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return Array.from(map.entries());
}

/** Start of a local day (and n days later) as a UTC ISO string for the API's from/to. */
export function dayStartIso(ymd: string, addDays = 0): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d + addDays).toISOString();
}

// ── Offline copy ────────────────────────────────
// The last list is kept on the phone so it can be read without a connection.
// The key carries the account, so a shared phone never shows someone else's.
function cacheKey(name: string): string | null {
  const user = getStoredUser();
  const who = user?.email ?? user?.phoneNumber;
  return who ? `theway_appts_${name}_${who.toLowerCase()}` : null;
}

function readCache<T>(name: string): T | null {
  const key = cacheKey(name);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(name: string, value: unknown) {
  const key = cacheKey(name);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the list still works, just not offline
  }
}

// ── Hooks ───────────────────────────────────────

/**
 * God child: my appointments (upcoming and the last 30 days), live.
 * supported = false when the API doesn't have appointments yet (older server).
 */
export function useMyAppointments() {
  const [list, setList] = useState<Appointment[] | null>(null);
  const [supported, setSupported] = useState(true);
  const [offline, setOffline] = useState(false);

  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<Appointment[]>("/api/appointments/mine");
      setList(data);
      setOffline(false);
      writeCache("mine", data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSupported(false);
        return;
      }
      setOffline(true);
      setList((current) => current ?? readCache<Appointment[]>("mine") ?? []);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);
  useHubEvent<{ id: string }>("AppointmentChanged", () => void reload());

  return { list, supported, offline, reload, setList };
}

/** God child: Father's open times for the next 60 days, live while the sheet is open. */
export function useOpenSlots(enabled: boolean) {
  const [slots, setSlots] = useState<OpenSlot[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    const today = toLocalYmd(new Date());
    try {
      const data = await apiFetch<OpenSlot[]>(
        `/api/appointments/open?from=${encodeURIComponent(new Date().toISOString())}&to=${encodeURIComponent(dayStartIso(today, 61))}`
      );
      setSlots(data);
      setFailed(false);
    } catch {
      setFailed(true);
      setSlots((s) => s ?? []);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);
  useHubEvent<unknown>("SlotsChanged", () => {
    if (enabled) void reload();
  });

  return { slots, failed, reload };
}

/**
 * Father: his open times and appointments between two local days, live.
 * Pass the same from/to to share one offline copy per view.
 */
export function useSchedule(fromYmd: string, toYmd: string, cacheName?: string) {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [supported, setSupported] = useState(true);
  const [offline, setOffline] = useState(false);

  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<Schedule>(
        `/api/schedule?from=${encodeURIComponent(dayStartIso(fromYmd))}&to=${encodeURIComponent(dayStartIso(toYmd))}`
      );
      setSchedule(data);
      setOffline(false);
      if (cacheName) writeCache(cacheName, { fromYmd, toYmd, data });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSupported(false);
        return;
      }
      setOffline(true);
      const cached = cacheName ? readCache<{ fromYmd: string; toYmd: string; data: Schedule }>(cacheName) : null;
      setSchedule(
        (current) =>
          current ?? (cached && cached.fromYmd === fromYmd && cached.toYmd === toYmd ? cached.data : { slots: [], appointments: [] })
      );
    }
  }, [fromYmd, toYmd, cacheName]);

  useEffect(() => {
    setSchedule(null);
    void reload();
  }, [reload]);
  useHubEvent<{ id: string }>("AppointmentChanged", () => void reload());

  return { schedule, supported, offline, reload };
}
