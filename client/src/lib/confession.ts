// ── The confession planner's engine (pure logic, no storage, no screens) ──
//
// PRIVACY: nothing in the planner ever talks to the server. The session lives
// only in this phone's IndexedDB (lib/confessionStore.ts), deletes itself
// KEEP_DAYS after it was started, and is erased at logout with the rest of the
// local data. An ESLint rule (.eslintrc.json) blocks network code in these files.
//
// A session is a small state machine:
//
//   answering ──(last answer)──► reviewing ──(save)──► saved
//       ▲                            │
//       └────────(previous)──────────┘
//
//   • answering: one question at a time; every answer is saved at once, so an
//     interruption loses nothing and "Continue" resumes at currentIndex.
//   • reviewing: all answered; the person writes their personal notes and
//     reads the list, and can still go back and change answers.
//   • saved: kept for the confession; answers are locked, notes stay editable.
//   Leaving every state: Delete, or the 7 days run out (the row is removed).

import { CONTENT_VERSION, QUESTIONS } from "@/data/confession/questions";
import type { Bilingual, CategoryId, ConfessionQuestion, LifeState } from "@/data/confession/types";

/**
 * Every part, in the order asked: the three everyone has, then married
 * people's own part, then church servants' own part.
 */
export const CATEGORIES: CategoryId[] = ["god", "neighbour", "self", "marriage", "service"];
/**
 * Up to 2.0.1 the married and servants' parts came first. A list keeps the
 * order it was started in: its place (currentIndex) counts questions in that
 * order, so changing it halfway would skip some and ask others twice.
 */
const EARLIER_CATEGORIES: CategoryId[] = ["marriage", "service", "god", "neighbour", "self"];
const EARLIER_ORDER_VERSIONS: readonly string[] = ["e51b1c7f52ac", "ce666e5ff716"]; // 2.0.0, 2.0.1
/** The states of life to choose from. Serving in the church is a switch on top ("servant" questions). */
export const LIFE_STATES: LifeState[] = ["single", "married"];
export const KEEP_DAYS = 7;
export const NOTE_MAX_CHARS = 500;
export const REFLECTION_MAX_CHARS = 2000; // each personal note

export type Answer = "righteous" | "repenting";
export type SessionStatus = "answering" | "reviewing" | "saved";
export type PersonalNote = "reflection" | "forFather";

export interface ConfessionSession {
  id: "current"; // one session per phone
  contentVersion: string; // the questions it was answered against
  state: LifeState; // "single" or "married"
  serves: boolean; // "I serve in the church": the servants' part is added
  answers: Record<string, Answer>; // question id → answer
  notes: Record<string, string>; // question id → note (list items only)
  // The two personal notes at the end of the client's planner
  reflection: string; // "What I noticed from the examination"
  forFather: string; // "What I want to discuss with my Father of repentance"
  currentIndex: number; // 0..questions.length (= length when all answered)
  status: SessionStatus;
  createdAt: string; // ISO
  expiresAt: string; // ISO: createdAt + KEEP_DAYS, never extended
  savedAt?: string;
}

export type SessionEvent =
  | { type: "answer"; questionId: string; answer: Answer }
  | { type: "previous" }
  | { type: "reflect"; field: PersonalNote; text: string }
  | { type: "note"; questionId: string; text: string }
  | { type: "save" };

/**
 * Whose questions: the state of life, whether they serve in the church, and
 * the version the list was started with (it decides the order of the parts).
 */
export type Examinee = Pick<ConfessionSession, "state" | "serves" | "contentVersion">;

const orderFor = (who: Examinee): CategoryId[] =>
  EARLIER_ORDER_VERSIONS.includes(who.contentVersion) ? EARLIER_CATEGORIES : CATEGORIES;

/** The questions for a person, in the order they're asked. */
export function questionsFor(who: Examinee): ConfessionQuestion[] {
  const own = QUESTIONS.filter((q) => q.states.includes(who.state) || (who.serves && q.states.includes("servant")));
  return orderFor(who).flatMap((category) => own.filter((q) => q.category === category));
}

/**
 * The parts a person has, in the order asked: Single has three, Married four;
 * serving in the church adds one more.
 */
export function partsFor(who: Examinee): CategoryId[] {
  const own = questionsFor(who);
  return orderFor(who).filter((category) => own.some((q) => q.category === category));
}

/** A state of life (or serving in the church) with no questions yet is shown as "coming soon". */
export function hasQuestions(state: LifeState): boolean {
  return QUESTIONS.some((q) => q.states.includes(state));
}

export function newSession(state: LifeState, serves: boolean, now = new Date()): ConfessionSession {
  return {
    id: "current",
    contentVersion: CONTENT_VERSION,
    state,
    serves,
    answers: {},
    notes: {},
    reflection: "",
    forFather: "",
    currentIndex: 0,
    status: "answering",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + KEEP_DAYS * 86_400_000).toISOString(),
  };
}

/**
 * A session as stored may predate a field: lists saved before the personal
 * notes were split in two have no forFather, and lists from before the
 * servants' part have no serves. Fill in what's missing on load.
 */
export function upgradeSession(stored: ConfessionSession): ConfessionSession {
  return {
    ...stored,
    serves: stored.serves ?? false,
    reflection: stored.reflection ?? "",
    forFather: stored.forFather ?? "",
  };
}

/**
 * Older question sets whose questions are the same as today's: only words were
 * corrected or the parts moved (see EARLIER_CATEGORIES); every id kept its
 * meaning and its place within its part. A session made with one of them
 * carries on. Keyed by the version they match, so the next import switches
 * this off by itself.
 */
const SAME_QUESTIONS: Record<string, readonly string[]> = {
  // 2.0.2: the married and servants' parts moved last. 2.0.1: "Father of repentance" renamed in Amharic
  baf9fa8a7500: ["ce666e5ff716", "e51b1c7f52ac"],
};

/** Expired, or answered against questions that have since changed. */
export function isUsable(session: ConfessionSession, now = new Date()): boolean {
  const sameQuestions =
    session.contentVersion === CONTENT_VERSION ||
    (SAME_QUESTIONS[CONTENT_VERSION]?.includes(session.contentVersion) ?? false);
  return sameQuestions && new Date(session.expiresAt) > now;
}

/** Calendar days until it deletes itself: 7 on the day it's started, 0 on the last day. */
export function daysLeft(session: ConfessionSession, now = new Date()): number {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date(session.expiresAt)) - midnight(now)) / 86_400_000);
  return Math.max(0, days);
}

/**
 * The state machine: the next session after an event. Events that don't apply
 * in the current state return the session unchanged (e.g. answering once saved).
 */
export function reduce(session: ConfessionSession, event: SessionEvent): ConfessionSession {
  const total = questionsFor(session).length;
  switch (event.type) {
    case "answer": {
      if (session.status !== "answering") return session;
      const currentIndex = Math.min(session.currentIndex + 1, total);
      return {
        ...session,
        answers: { ...session.answers, [event.questionId]: event.answer },
        currentIndex,
        status: currentIndex >= total ? "reviewing" : "answering",
      };
    }
    case "previous": {
      if (session.status === "saved" || session.currentIndex === 0) return session;
      return { ...session, currentIndex: session.currentIndex - 1, status: "answering" };
    }
    case "reflect": {
      if (session.status === "answering") return session;
      return { ...session, [event.field]: event.text.slice(0, REFLECTION_MAX_CHARS) };
    }
    case "note": {
      if (session.status === "answering") return session;
      const notes = { ...session.notes };
      const text = event.text.slice(0, NOTE_MAX_CHARS);
      if (text.trim()) notes[event.questionId] = text;
      else delete notes[event.questionId];
      return { ...session, notes };
    }
    case "save": {
      if (session.status !== "reviewing") return session;
      return { ...session, status: "saved", savedAt: new Date().toISOString() };
    }
  }
}

/** Index of the first question of each category (for "Part n" screens). */
export function categoryStarts(questions: ConfessionQuestion[]): Map<number, CategoryId> {
  const starts = new Map<number, CategoryId>();
  questions.forEach((q, i) => {
    if (i === 0 || questions[i - 1].category !== q.category) starts.set(i, q.category);
  });
  return starts;
}

export interface TopicGroup {
  /** Stable React key: the topic's English name, or "" for items without a topic. */
  key: string;
  topic?: Bilingual;
  questions: ConfessionQuestion[];
}

/**
 * Questions grouped by topic, in the order topics first appear. Items without
 * a topic (the client's list has none) make one group with no heading.
 */
export function groupByTopic(questions: ConfessionQuestion[]): TopicGroup[] {
  const groups = new Map<string, TopicGroup>();
  for (const q of questions) {
    const key = q.topic?.en ?? "";
    if (!groups.has(key)) groups.set(key, { key, topic: q.topic, questions: [] });
    groups.get(key)!.questions.push(q);
  }
  return Array.from(groups.values());
}

/** Whether the personal notes have anything in them (reading mode shows them as a page). */
export function hasPersonalNotes(session: ConfessionSession): boolean {
  return Boolean(session.reflection.trim() || session.forFather.trim());
}

/** The person's list for one category: the items they are repenting of, by topic. */
export function listFor(session: ConfessionSession, category: CategoryId): TopicGroup[] {
  const repenting = questionsFor(session).filter(
    (q) => q.category === category && session.answers[q.id] === "repenting"
  );
  return groupByTopic(repenting);
}
