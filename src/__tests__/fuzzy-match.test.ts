import { describe, it, expect } from "vitest";
import {
  levenshteinDistance,
  similarity,
  katakanaToHiragana,
  hiraganaToKatakana,
  normalizeCompanyName,
  normalizedSimilarity,
} from "@/lib/extraction/fuzzy-match";

describe("levenshteinDistance", () => {
  it("returns 0 for identical strings", () => {
    expect(levenshteinDistance("abc", "abc")).toBe(0);
  });

  it("returns length of other string when one is empty", () => {
    expect(levenshteinDistance("", "abc")).toBe(3);
    expect(levenshteinDistance("abc", "")).toBe(3);
  });

  it("returns 0 for two empty strings", () => {
    expect(levenshteinDistance("", "")).toBe(0);
  });

  it("calculates single character substitution", () => {
    expect(levenshteinDistance("cat", "bat")).toBe(1);
  });

  it("calculates single character insertion", () => {
    expect(levenshteinDistance("cat", "cats")).toBe(1);
  });

  it("calculates single character deletion", () => {
    expect(levenshteinDistance("cats", "cat")).toBe(1);
  });

  it("calculates distance for completely different strings", () => {
    expect(levenshteinDistance("abc", "xyz")).toBe(3);
  });

  it("handles Japanese characters", () => {
    expect(levenshteinDistance("東京都", "東京")).toBe(1);
    expect(levenshteinDistance("株式会社", "株式会")).toBe(1);
  });
});

describe("similarity", () => {
  it("returns 1.0 for identical strings", () => {
    expect(similarity("hello", "hello")).toBe(1.0);
  });

  it("returns 1.0 for two empty strings", () => {
    expect(similarity("", "")).toBe(1.0);
  });

  it("returns 0 for completely different strings of equal length", () => {
    expect(similarity("abc", "xyz")).toBe(0);
  });

  it("returns value between 0 and 1 for partially similar strings", () => {
    const score = similarity("kitten", "sitting");
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });

  it("returns higher score for more similar strings", () => {
    const scoreHigh = similarity("test", "tset");
    const scoreLow = similarity("test", "xxxx");
    expect(scoreHigh).toBeGreaterThan(scoreLow);
  });
});

describe("katakanaToHiragana", () => {
  it("converts katakana to hiragana", () => {
    expect(katakanaToHiragana("カタカナ")).toBe("かたかな");
  });

  it("leaves hiragana unchanged", () => {
    expect(katakanaToHiragana("ひらがな")).toBe("ひらがな");
  });

  it("leaves non-kana characters unchanged", () => {
    expect(katakanaToHiragana("ABC123")).toBe("ABC123");
  });

  it("handles mixed content", () => {
    expect(katakanaToHiragana("テスト test")).toBe("てすと test");
  });
});

describe("hiraganaToKatakana", () => {
  it("converts hiragana to katakana", () => {
    expect(hiraganaToKatakana("ひらがな")).toBe("ヒラガナ");
  });

  it("leaves katakana unchanged", () => {
    expect(hiraganaToKatakana("カタカナ")).toBe("カタカナ");
  });

  it("handles mixed content", () => {
    expect(hiraganaToKatakana("てすと test")).toBe("テスト test");
  });
});

describe("normalizeCompanyName", () => {
  it("expands (株) to 株式会社", () => {
    expect(normalizeCompanyName("(株)テスト")).toContain("株式会社");
  });

  it("expands full-width（株）to 株式会社", () => {
    expect(normalizeCompanyName("（株）テスト")).toContain("株式会社");
  });

  it("expands (有) to 有限会社", () => {
    expect(normalizeCompanyName("(有)テスト")).toContain("有限会社");
  });

  it("expands (合) to 合同会社", () => {
    expect(normalizeCompanyName("(合)テスト")).toContain("合同会社");
  });

  it("removes whitespace", () => {
    expect(normalizeCompanyName("株式会社 テスト")).toBe(
      katakanaToHiragana("株式会社テスト")
    );
  });

  it("normalizes katakana to hiragana", () => {
    const result = normalizeCompanyName("テスト");
    expect(result).toBe("てすと");
  });
});

describe("normalizedSimilarity", () => {
  it("returns 1.0 for same company name with different notation", () => {
    const score = normalizedSimilarity("(株)テスト", "株式会社テスト");
    expect(score).toBe(1.0);
  });

  it("returns 1.0 for full-width and half-width variants", () => {
    const score = normalizedSimilarity("（株）テスト", "(株)テスト");
    expect(score).toBe(1.0);
  });

  it("returns high score for names with minor differences", () => {
    const score = normalizedSimilarity("株式会社テスト", "株式会社テスト商事");
    expect(score).toBeGreaterThan(0.7);
  });

  it("returns low score for completely different companies", () => {
    const score = normalizedSimilarity("株式会社アルファ", "有限会社ベータ");
    expect(score).toBeLessThan(0.5);
  });

  it("handles kana normalization in comparison", () => {
    // Katakana and hiragana versions of the same name
    const score = normalizedSimilarity("テスト", "てすと");
    expect(score).toBe(1.0);
  });
});
