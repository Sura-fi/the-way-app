// The shape of the confession planner's content (the questions themselves live
// in questions.ts, generated from content/confession/questions.csv).

export type LifeState = "single" | "married" | "servant";
export type CategoryId = "god" | "neighbour" | "self";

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
  /** Short heading the report groups by, e.g. "Prayer". */
  topic: Bilingual;
  /** The commandment it relates to, if any. */
  commandment?: Bilingual;
  /** Asked one at a time: "Have you…?" */
  question: Bilingual;
  /** How it reads in the person's list: "I have…" */
  summary: Bilingual;
  /** Bible references, e.g. { en: "Exodus 20:3", am: "ዘፀ 20፥3" }. */
  refs: Bilingual[];
}
