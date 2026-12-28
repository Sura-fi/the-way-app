"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { db, LocalDailyLog } from "@/lib/db";
import { apiFetch } from "@/lib/api";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { pushDay } from "@/lib/sync";
import type { ActivityKey, ActivitySelections } from "@/lib/activities";
import type { ChecklistResponse } from "@/lib/types";
import { todayYmd } from "@/lib/dates";
import { setOpenActivitiesBadge } from "@/lib/badge";

// ── The 5 activity keys and a day's selections (defined in lib/activities) ──
export type ToggleKey = ActivityKey;
export type ChecklistState = ActivitySelections;

const DEFAULT_STATE: ChecklistState = {
  prayer: [],
  bibleReading: [],
  spiritualBooks: [],
  goodDeeds: [],
  avoidingEvil: [],
};

function ensureArray(v: unknown): string[] {
  if (Array.isArray(v)) return v;
  return [];
}

function toState(src: ChecklistState): ChecklistState {
  return {
    prayer: ensureArray(src.prayer),
    bibleReading: ensureArray(src.bibleReading),
    spiritualBooks: ensureArray(src.spiritualBooks),
    goodDeeds: ensureArray(src.goodDeeds),
    avoidingEvil: ensureArray(src.avoidingEvil),
  };
}

// Cache the server's copy locally, unless a local edit is waiting to be sent.
// Runs in a transaction so the "is it pending?" check and the write can't be
// split by another write in between.
async function cacheServerCopy(logDate: string, state: ChecklistState, updatedAt: string) {
  await db.transaction("rw", db.dailyLogs, async () => {
    const existing = await db.dailyLogs.where("logDate").equals(logDate).first();
    if (existing?.syncStatus === "pending") return; // local edit wins
    const row = { logDate, ...state, syncStatus: "synced" as const, updatedAt };
    if (existing?.id) {
      await db.dailyLogs.update(existing.id, row);
    } else {
      await db.dailyLogs.add(row as LocalDailyLog);
    }
  });
}

// ── The Hook ────────────────────────────────────
export function useChecklist() {
  const [checklist, setChecklist] = useState<ChecklistState>(DEFAULT_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { isOnline } = useOnline();

  const today = todayYmd();

  // Always-latest mirror of `checklist` so debounced/immediate writes never
  // act on a stale closure (e.g. a chip click right after typing).
  const checklistRef = useRef(checklist);
  checklistRef.current = checklist;

  // Pending debounce timer for typed free-text ("Other") saves.
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bumped on every local edit. A server response that arrives after an edit
  // is stale and must not overwrite what the user just did.
  const editVersion = useRef(0);

  // ── Load today's checklist on mount / reconnect ─
  useEffect(() => {
    let cancelled = false;

    async function loadChecklist() {
      setIsLoading(true);
      const versionAtStart = editVersion.current;
      const isStale = () => cancelled || editVersion.current !== versionAtStart;

      // 1. Local DB first (instant, works offline)
      const localLog = await db.dailyLogs.where("logDate").equals(today).first();
      if (localLog && !isStale()) {
        setChecklist(toState(localLog));
      }

      // 2. Online: reconcile with the server
      if (isOnline) {
        try {
          if (localLog?.syncStatus === "pending") {
            // The phone has edits the server hasn't seen (made offline, or a
            // failed save). Send them first; never let the server's older copy
            // overwrite them.
            await pushDay(today);
          } else {
            const response = await apiFetch<ChecklistResponse>(
              `/api/checklist/today?date=${today}`
            );
            if (response && response.id && !isStale()) {
              const serverState = toState(response);
              setChecklist(serverState);
              await cacheServerCopy(today, serverState, response.updatedAt);
            }
          }
        } catch {
          // Server unreachable — local data is fine, sync happens later
        }
      }

      if (!cancelled) setIsLoading(false);
    }

    loadChecklist();
    return () => {
      cancelled = true;
    };
  }, [today, isOnline]);

  // ── Save full state to Dexie ─────────────────
  // The local row is always written first and marked "pending"; the server
  // copy follows. That ordering is what makes the app work offline.
  const saveToDexie = useCallback(
    async (state: ChecklistState) => {
      const logData = {
        logDate: today,
        ...state,
        syncStatus: "pending" as const,
        updatedAt: new Date().toISOString(),
      };

      await db.transaction("rw", db.dailyLogs, async () => {
        const existing = await db.dailyLogs.where("logDate").equals(today).first();
        if (existing?.id) {
          await db.dailyLogs.update(existing.id, logData);
        } else {
          await db.dailyLogs.add(logData as LocalDailyLog);
        }
      });
    },
    [today]
  );

  // ── Sync full state to server ────────────────
  const syncToServer = useCallback(
    async () => {
      if (!isOnline) return;
      try {
        await pushDay(today);
      } catch {
        // Failed to sync — stays "pending", will sync later
      }
    },
    [today, isOnline]
  );

  // ── Persist a state to Dexie + server ─────────
  const persist = useCallback(
    async (state: ChecklistState) => {
      setIsSaving(true);
      await saveToDexie(state);
      await syncToServer();
      setIsSaving(false);
    },
    [saveToDexie, syncToServer]
  );

  // ── Set selections (immediate save) ───────────
  // Used by chips, skip, confirm, and field-blur.
  const setSelections = useCallback(
    (key: ToggleKey, selections: string[]) => {
      const next = { ...checklistRef.current, [key]: selections };
      checklistRef.current = next;
      editVersion.current += 1;
      setChecklist(next);

      // Cancel any pending typed-text save — this immediate write supersedes it.
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
        debounceTimer.current = null;
      }
      persist(next);
    },
    [persist]
  );

  // ── Set selections (debounced save) ───────────
  // Used by the "Other" free-text input so typing doesn't save every keystroke.
  const setSelectionsDebounced = useCallback(
    (key: ToggleKey, selections: string[]) => {
      const next = { ...checklistRef.current, [key]: selections };
      checklistRef.current = next;
      editVersion.current += 1;
      setChecklist(next);
      setIsSaving(true);

      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        debounceTimer.current = null;
        persist(checklistRef.current);
      }, 400);
    },
    [persist]
  );

  // ── Flush a pending save on unmount (safety net) ─
  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
        debounceTimer.current = null;
        persist(checklistRef.current);
      }
    };
  }, [persist]);

  // The app icon shows how many activities are still open today (installed apps only).
  const openCount = Object.values(checklist).filter((s) => s.length === 0).length;
  useEffect(() => {
    if (!isLoading) setOpenActivitiesBadge(openCount);
  }, [openCount, isLoading]);

  return { checklist, setSelections, setSelectionsDebounced, isLoading, isSaving };
}
