import Dexie, { type Table } from "dexie";
import type { BibleProgress } from "@/lib/bibleProgress";

// ── The shape of a daily log stored locally ─────
export interface LocalDailyLog {
  id?: number; // Auto-incremented by Dexie
  logDate: string; // "2026-05-26" format
  prayer: string[];
  bibleReading: string[];
  spiritualBooks: string[];
  goodDeeds: string[];
  avoidingEvil: string[];
  syncStatus: "pending" | "synced";
  updatedAt: string; // ISO timestamp
}

// ── The shape of the cached Priest quote ────────
export interface CachedQuote {
  id: string; // Always "active" — we only store one
  content: string;
  publisherName: string;
  publishedAt: string;
}

// ── Bible plan: marks made offline, waiting to sync ──
// Keyed by plan day, so only the LATEST intent per day is kept: marking and then
// un-marking a day offline sends just the un-mark.
export interface BibleQueueRow {
  planDay: number;
  read: boolean; // true = mark as read, false = undo
  localDate: string; // the phone's date when it happened ("YYYY-MM-DD")
  queuedAt: string; // ISO timestamp; also tells "sent" from "changed since"
}

// ── Bible plan: the last progress the server sent (shown offline) ──
export interface CachedBibleProgress extends BibleProgress {
  id: "me";
  savedOn: string; // the phone's date when it was saved ("YYYY-MM-DD")
}

// ── Define the database ─────────────────────────
class TheWayDB extends Dexie {
  dailyLogs!: Table<LocalDailyLog>;
  cachedQuote!: Table<CachedQuote>;
  bibleQueue!: Table<BibleQueueRow, number>;
  bibleProgress!: Table<CachedBibleProgress, string>;

  constructor() {
    super("TheWayDB");

    // Version 1: original schema
    this.version(1).stores({
      dailyLogs: "++id, logDate, syncStatus",
      cachedQuote: "id",
    });

    // Version 2: the yearly Bible plan (v2.0). Existing tables are unchanged;
    // Dexie upgrades phones on the old version automatically.
    // clearLocalData() wipes every table, so these are erased at logout too.
    this.version(2).stores({
      dailyLogs: "++id, logDate, syncStatus",
      cachedQuote: "id",
      bibleQueue: "planDay",
      bibleProgress: "id",
    });
  }
}

// ── Export a single instance ────────────────────
export const db = new TheWayDB();
