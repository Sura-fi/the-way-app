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
//   • reviewing: all answered; the person adds a reflection and reads the
//     list, and can still go back and change answers.
//   • saved: kept for the confession; answers are locked, notes stay editable.
//   Leaving every state: Delete, or the 7 days run out (the row is removed).

import { CONTENT_VERSION, QUESTIONS } from "@/data/confession/questions";
import type { Bilingual, CategoryId, ConfessionQuestion, LifeState } from "@/data/confession/types";

export const CATEGORIES: CategoryId[] = ["god", "neighbour", "self"];
export const LIFE_STATES: LifeState[] = ["single", "married", "servant"];
export const KEEP_DAYS = 7;
export const NOTE_MAX_CHARS = 500;
export const REFLECTION_MAX_CHARS = 2000;

export type Answer = "righteous" | "repenting";
export type SessionStatus = "answering" | "reviewing" | "saved";

export interface ConfessionSession {
  id: "current"; // one session per phone
  contentVersion: string; // the questions it was answered against
  state: LifeState;
  answers: Record<string, Answer>; // question id → answer
  notes: Record<string, string>; // question id → note (list items only)
  reflection: string;
  currentIndex: number; // 0..questions.length (= length when all answered)
  status: SessionStatus;
  createdAt: string; // ISO
  expiresAt: string; // ISO: createdAt + KEEP_DAYS, never extended
  savedAt?: string;
}

export type SessionEvent =
  | { type: "answer"; questionId: string; answer: Answer }
  | { type: "previous" }
  | { type: "reflect"; text: string }
  | { type: "note"; questionId: string; text: string }
  | { type: "save" };

/** The questions for a state of life, in the order they're asked. */
export function questionsFor(state: LifeState): ConfessionQuestion[] {
  return QUESTIONS.filter((q) => q.states.includes(state));
}

export function newSession(state: LifeState, now = new Date()): ConfessionSession {
  return {
    id: "current",
    contentVersion: CONTENT_VERSION,
    state,
    answers: {},
    notes: {},
    reflection: "",
    currentIndex: 0,
    status: "answering",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + KEEP_DAYS * 86_400_000).toISOString(),
  };
}

/** Expired, or answered against questions that have since changed. */
export function isUsable(session: ConfessionSession, now = new Date()): boolean {
  return session.contentVersion === CONTENT_VERSION && new Date(session.expiresAt) > now;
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
  const total = questionsFor(session.state).length;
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
      return { ...session, reflection: event.text.slice(0, REFLECTION_MAX_CHARS) };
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
  topic: Bilingual;
  questions: ConfessionQuestion[];
}

/** Questions grouped by topic, in the order topics first appear. */
export function groupByTopic(questions: ConfessionQuestion[]): TopicGroup[] {
  const groups = new Map<string, TopicGroup>();
  for (const q of questions) {
    const key = q.topic.en;
    if (!groups.has(key)) groups.set(key, { topic: q.topic, questions: [] });
    groups.get(key)!.questions.push(q);
  }
  return Array.from(groups.values());
}

/** The person's list for one category: the items they are repenting of, by topic. */
export function listFor(session: ConfessionSession, category: CategoryId): TopicGroup[] {
  const repenting = questionsFor(session.state).filter(
    (q) => q.category === category && session.answers[q.id] === "repenting"
  );
  return groupByTopic(repenting);
}
