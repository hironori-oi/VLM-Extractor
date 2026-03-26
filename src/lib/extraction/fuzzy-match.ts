/**
 * Levenshtein distance calculation between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return dp[m][n];
}

/**
 * Calculate string similarity (0.0 - 1.0) based on Levenshtein distance.
 */
export function similarity(a: string, b: string): number {
  if (a === b) return 1.0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1.0;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

/**
 * Normalize katakana to hiragana for comparison.
 */
export function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

/**
 * Normalize hiragana to katakana for comparison.
 */
export function hiraganaToKatakana(str: string): string {
  return str.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60)
  );
}

/**
 * Normalize company name variations.
 * - (株) -> 株式会社
 * - (有) -> 有限会社
 * - (合) -> 合同会社
 * - Remove common suffixes/prefixes for comparison
 */
export function normalizeCompanyName(str: string): string {
  let normalized = str.trim();

  // Expand abbreviations
  normalized = normalized
    .replace(/\(株\)/g, '株式会社')
    .replace(/\(有\)/g, '有限会社')
    .replace(/\(合\)/g, '合同会社')
    .replace(/（株）/g, '株式会社')
    .replace(/（有）/g, '有限会社')
    .replace(/（合）/g, '合同会社');

  // Remove whitespace
  normalized = normalized.replace(/\s+/g, '');

  // Normalize kana
  normalized = katakanaToHiragana(normalized);

  return normalized;
}

/**
 * Calculate similarity with normalization applied.
 */
export function normalizedSimilarity(a: string, b: string): number {
  const normA = normalizeCompanyName(a);
  const normB = normalizeCompanyName(b);
  return similarity(normA, normB);
}
