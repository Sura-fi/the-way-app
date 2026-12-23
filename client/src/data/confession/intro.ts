import am from "./prose.am.json";
import en from "./prose.en.json";
import type { Bilingual } from "./types";

// The opening pages of the client's confession planner: the notice, the four
// steps of repentance and the rules of confession ("About confession" page).
// Amharic from their document (prose.am.json); English is our draft (prose.en.json).

const pair = (amText: string, enText: string): Bilingual => ({ am: amText, en: enText });
const pairs = (amList: string[], enList: string[]) => amList.map((text, i) => pair(text, enList[i]));

export const CONFESSION_INTRO = {
  /** "In the name of the Father, and of the Son, and of the Holy Spirit…" */
  opening: pair(am.opening, en.opening),
  notice: {
    title: pair(am.notice.title, en.notice.title),
    paragraphs: pairs(am.notice.paragraphs, en.notice.paragraphs),
  },
  steps: {
    title: pair(am.steps.title, en.steps.title),
    lead: pair(am.steps.lead, en.steps.lead),
    /** Each step: a short name ("Confessing before God") and what it means. */
    items: am.steps.items.map((step, i) => ({
      title: pair(step.title, en.steps.items[i].title),
      text: pair(step.text, en.steps.items[i].text),
    })),
  },
  rules: {
    title: pair(am.rules.title, en.rules.title),
    items: pairs(am.rules.items, en.rules.items),
  },
};

/**
 * The notice's line that the planner does not replace ("የሚተካ አይደለም") the
 * absolution received through the priest. Shown on the planner's home screen too.
 */
export const ABSOLUTION_NOTE: Bilingual | undefined = CONFESSION_INTRO.notice.paragraphs.find((p) => p.am.includes("የሚተካ"));
