import am from "./prose.am.json";
import en from "./prose.en.json";
import type { Bilingual } from "./types";

// The prayers of the client's confession planner. The Amharic comes from their
// document (prose.am.json, written by scripts/confession-from-docx.py); the
// English is our translation (prose.en.json), a draft until they approve it.
// `npm run check:confession` makes sure the two files have the same shape.

const pair = (amText: string, enText: string): Bilingual => ({ am: amText, en: enText });

export interface ConfessionPrayer {
  /** Anchor on the prayers page. */
  id: string;
  title: Bilingual;
  /** A prayer is one paragraph; a Psalm has one line per verse (as in the document). */
  lines: Bilingual[];
  psalm: boolean;
}

/** Before confession: the prayer, then Psalms 6, 25 and 51 (24 and 50 in the Ethiopian Bible). */
export const PRAYERS_BEFORE: ConfessionPrayer[] = [
  {
    id: "prayer-before",
    title: pair(am.prayerBefore.title, en.prayerBefore.title),
    lines: [pair(am.prayerBefore.text, en.prayerBefore.text)],
    psalm: false,
  },
  ...am.psalms.map((psalm, i) => ({
    id: `psalm-${i + 1}`,
    title: pair(psalm.title, en.psalms[i].title),
    lines: psalm.verses.map((verse, k) => pair(verse, en.psalms[i].verses[k])),
    psalm: true,
  })),
];

/** After confession: a prayer of thanksgiving, then Psalms 30, 32 and 66. */
export const PRAYER_AFTER: ConfessionPrayer = {
  id: "prayer-after",
  title: pair(am.prayerAfter.title, en.prayerAfter.title),
  lines: [pair(am.prayerAfter.text, en.prayerAfter.text)],
  psalm: false,
};

/** Psalms 30, 32 and 66, prayed after confession (in full, one line per verse as in the document). */
export const PSALMS_AFTER: ConfessionPrayer[] = am.psalmsAfter.map((psalm, i) => ({
  id: `psalm-after-${i + 1}`,
  title: pair(psalm.title, en.psalmsAfter[i].title),
  lines: psalm.verses.map((verse, k) => pair(verse, en.psalmsAfter[i].verses[k])),
  psalm: true,
}));

/** "Glory be to God", the document's last line. */
export const CLOSING: Bilingual = pair(am.closing, en.closing);
