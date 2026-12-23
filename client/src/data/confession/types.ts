// The shape of the confession planner's content (the questions themselves live
// in questions.ts, generated from content/confession/questions.csv).

export type LifeState = "single" | "married" | "servant";
/** The parts of the list. "marriage" is married people's own part, asked first. */
export type CategoryId = "marriage" | "god" | "neighbour" | "self";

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
  /** The client's second line under an item: an explanation, shown smaller under the question. */
  note?: Bilingual;
  /** A caring line for a hard item (e.g. thoughts of suicide): where to find help. Approved by the client. */
  support?: Bilingual;
  /** How it reads in the person's list. The same as `question` unless the CSV gives one. */
  summary: Bilingual;
  /** Bible references, e.g. { en: "Galatians 5:20", am: "ገላ 5፡20" }. */
  refs: Bilingual[];
}
