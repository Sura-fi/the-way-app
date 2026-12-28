// The shape of the confession planner's content (the questions themselves live
// in questions.ts, generated from content/confession/questions.csv).

/**
 * Who a question is for. "single" and "married" are the states of life (one is
 * chosen); "servant" is added on top of either by "I serve in the church".
 */
export type LifeState = "single" | "married" | "servant";
/**
 * The parts of the list. "marriage" (married people) and "service" (church
 * servants) are parts of their own, asked before the three everyone has.
 */
export type CategoryId = "marriage" | "service" | "god" | "neighbour" | "self";

export interface Bilingual {
  am: string;
  en: string;
}

export interface ConfessionQuestion {
  /** Stable within one CONTENT_VERSION; saved answers refer to it. */
  id: string;
  /** Which states of life get this question. */
  states: LifeState[];
  category: CategoryId;
  /** Optional heading the list groups by, e.g. "Prayer". Without one, items are listed by part only. */
  topic?: Bilingual;
  /** The commandment it relates to, if any. */
  commandment?: Bilingual;
  /** The item, asked one at a time. The client's items read "I have…"; may hold line breaks (ሀ) ለ) ሐ)). */
  question: Bilingual;
  /**
   * The item asks whether a duty was done ("Have you kept…?"), so "yes" is the
   * righteous answer and the hints under the two answers are worded for that.
   */
  asksDuty?: boolean;
  /** The client's second line under an item: an explanation, shown smaller under the question. */
  note?: Bilingual;
  /** A caring line for a hard item (e.g. thoughts of suicide): where to find help. Approved by the client. */
  support?: Bilingual;
  /** How it reads in the person's list. The same as `question` unless the CSV gives one. */
  summary: Bilingual;
  /** Bible references, e.g. { en: "Galatians 5:20", am: "ገላ 5፡20" }. */
  refs: Bilingual[];
}
