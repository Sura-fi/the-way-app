// Which language's confession content is the client's approved text.
// The Amharic comes from the client's own document; the English is our
// translation until they approve it (like INTRO_ENGLISH_APPROVED for the Bible plan).

export const CONTENT_APPROVED: Record<"am" | "en", boolean> = {
  am: true, // the client's own document (2026-11-21)
  en: false, // our translation: waiting for the client's approval
};

/**
 * What a screen should say about the content in this language:
 *   "approved"     nothing
 *   "translation"  the original is approved, this translation isn't yet
 *   "draft"        placeholder content, to be replaced
 */
export function contentStatus(lang: "am" | "en"): "approved" | "translation" | "draft" {
  if (CONTENT_APPROVED[lang]) return "approved";
  return CONTENT_APPROVED.am ? "translation" : "draft";
}
