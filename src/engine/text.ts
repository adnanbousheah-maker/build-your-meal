/**
 * Customer-entered text (names, burger names on share cards): trimmed,
 * length-limited and with profanity masked, in Arabic and English.
 */

const EN = ["fuck", "fucking", "shit", "bitch", "asshole", "dick", "cunt", "bastard", "whore", "slut", "pussy", "nigger", "faggot"];
// Normalised forms (see normalizeAr): ة→ه, ى→ي, أإآ→ا
const AR = ["شرموط", "شرموطه", "شراميط", "عرص", "منيك", "منيوك", "قحبه", "كس", "كسمك", "زب", "طيز", "خرا", "خره", "نيك", "متناك", "لوطي"];
const AR_PREFIXES = ["", "و", "ف", "ب", "ل", "ال", "يا", "وال", "بال"];

export function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ٰٟـ]/g, "") // harakat + tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

function isBad(word: string): boolean {
  const w = word.toLowerCase();
  if (EN.some((b) => w === b || w === b + "s" || w === b + "es")) return true;
  const ar = normalizeAr(word);
  return AR.some((b) => AR_PREFIXES.some((p) => ar === p + b));
}

export function hasProfanity(text: string): boolean {
  return text.split(/[^\p{L}\p{N}]+/u).some((w) => w && isBad(w));
}

/** Clean user text for display: collapse spaces, cap length, mask bad words. */
export function cleanCustomerText(text: string, maxLength = 24): string {
  const collapsed = text
    .replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const masked = collapsed.replace(/[\p{L}\p{N}]+/gu, (w) => (isBad(w) ? "•".repeat(Math.min(w.length, 4)) : w));
  return [...masked].slice(0, maxLength).join("").trim();
}
