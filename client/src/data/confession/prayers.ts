import type { Bilingual } from "./types";

// The "Confessional prayers" card on the planner's home screen.
// DRAFT: short prayers from Scripture until the client sends the real ones.

/** true until the client's real questions and prayers replace the drafts */
export const CONFESSION_CONTENT_IS_DRAFT = true;

export interface ConfessionPrayer {
  title: Bilingual;
  text: Bilingual;
  ref?: Bilingual;
}

export const PRAYERS: ConfessionPrayer[] = [
  {
    title: { en: "Before you begin", am: "ከመጀመርዎ በፊት" },
    text: {
      en: "Lord, open my eyes to see my sins as You see them, and give me true repentance.",
      am: "አቤቱ፥ ኃጢአቴን አንተ እንደምታየው አይ ዘንድ ዓይኖቼን ክፈት፤ እውነተኛ ንስሐንም ስጠኝ።",
    },
  },
  {
    title: { en: "The tax collector's prayer", am: "የቀራጩ ጸሎት" },
    text: {
      en: "God, be merciful to me, a sinner.",
      am: "አምላክ ሆይ፥ እኔን ኃጢአተኛውን ማረኝ።",
    },
    ref: { en: "Luke 18:13", am: "ሉቃ 18፥13" },
  },
  {
    title: { en: "The prodigal son's return", am: "የጠፋው ልጅ መመለስ" },
    text: {
      en: "Father, I have sinned against heaven and before you, and I am no longer worthy to be called your son.",
      am: "አባት ሆይ፥ በሰማይና በፊትህ በደልሁ፤ ወደ ፊትም ልጅህ ልባል አይገባኝም።",
    },
    ref: { en: "Luke 15:18-19", am: "ሉቃ 15፥18-19" },
  },
  {
    title: { en: "A clean heart", am: "ንጹሕ ልብ" },
    text: {
      en: "Create in me a clean heart, O God, and renew a right spirit within me.",
      am: "አቤቱ፥ ንጹሕ ልብን ፍጠርልኝ፥ የቀናውንም መንፈስ በውስጤ አድስ።",
    },
    ref: { en: "Psalm 51:10 (50:10 in the Ethiopian Bible)", am: "መዝ 50፥10" },
  },
];
