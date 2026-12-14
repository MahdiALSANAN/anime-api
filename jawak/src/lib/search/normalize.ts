/** Arabic-aware normalisation for matching (not for display). */
export function normalizeAr(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[ً-ٰٟۖ-ۭ]/g, "") // tashkeel / Quranic marks
    .replace(/ـ/g, "") // tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip the Arabic definite article from each word ("القطيف" → "قطيف"). */
export function stripArticle(s: string): string {
  return s
    .split(" ")
    .map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w))
    .join(" ");
}

/** Whole-phrase containment on word boundaries. */
export function containsPhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}
