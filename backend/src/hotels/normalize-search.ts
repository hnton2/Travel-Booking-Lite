/**
 * Mirrors normalize_text() in the database ("Đà Nẵng" -> "da nang"), and turns
 * punctuation into spaces so that LIKE wildcards in user input do nothing.
 */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
