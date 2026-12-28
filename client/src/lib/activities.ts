export const OTHER_KEY = "Other";
export const OTHER_PREFIX = "Other:";
export const MAX_OTHER_LENGTH = 80;

export function isOtherEntry(s: string): boolean {
  return s === OTHER_KEY || s.startsWith(OTHER_PREFIX);
}

export function getOtherText(selections: string[]): string {
  const entry = selections.find(isOtherEntry);
  if (!entry) return "";
  return entry.startsWith(OTHER_PREFIX) ? entry.slice(OTHER_PREFIX.length) : "";
}

// Removes an "Other:" entry that has no text, so a blank custom entry never
// counts as a selection when the user confirms.
export function stripEmptyOther(selections: string[]): string[] {
  return selections.filter((s) => !(isOtherEntry(s) && getOtherTextOf(s).length === 0));
}

function getOtherTextOf(s: string): string {
  if (s.startsWith(OTHER_PREFIX)) return s.slice(OTHER_PREFIX.length);
  if (s === OTHER_KEY) return "";
  return s;
}

// ── The five daily activities (single source of truth) ──
// The keys match the server's ChecklistResponse fields; the order is the order
// shown in the app. labelKey / choiceKey point into the locale files.
export type ActivityKey =
  | "prayer"
  | "bibleReading"
  | "spiritualBooks"
  | "goodDeeds"
  | "avoidingEvil";

/** The selections for one day: one list of chosen options per activity. */
export type ActivitySelections = Record<ActivityKey, string[]>;

export interface ActivityDefinition {
  key: ActivityKey;
  labelKey: string;
  choiceKey: string;
}

export const ACTIVITIES: readonly ActivityDefinition[] = [
  { key: "prayer", labelKey: "today.prayer", choiceKey: "prayer_choices" },
  { key: "bibleReading", labelKey: "today.bible_reading", choiceKey: "bible_choices" },
  { key: "spiritualBooks", labelKey: "today.spiritual_books", choiceKey: "spiritual_choices" },
  { key: "goodDeeds", labelKey: "today.good_deeds", choiceKey: "deeds_choices" },
  { key: "avoidingEvil", labelKey: "today.avoiding_evil", choiceKey: "evil_choices" },
];

export const ACTIVITY_KEYS: readonly ActivityKey[] = ACTIVITIES.map((a) => a.key);

/** How many of the five activities have at least one selection (0–5). */
export function countCompletedActivities(log: Partial<ActivitySelections> | null | undefined): number {
  if (!log) return 0;
  return ACTIVITY_KEYS.filter((key) => Array.isArray(log[key]) && log[key]!.length > 0).length;
}
