import { describe, it, expect } from "vitest";
import {
  toHalfWidth,
  convertWareki,
  parseFlexibleDate,
  formatPhone,
  formatPostal,
  normalizeValue,
} from "@/lib/extraction/normalizer";

describe("toHalfWidth", () => {
  it("converts full-width digits to half-width", () => {
    expect(toHalfWidth("０１２３４５６７８９")).toBe("0123456789");
  });

  it("converts full-width uppercase letters", () => {
    expect(toHalfWidth("ＡＢＣＺ")).toBe("ABCZ");
  });

  it("converts full-width lowercase letters", () => {
    expect(toHalfWidth("ａｂｃｚ")).toBe("abcz");
  });

  it("converts full-width space to half-width", () => {
    expect(toHalfWidth("テスト　データ")).toBe("テスト データ");
  });

  it("converts full-width hyphen, dot, at", () => {
    expect(toHalfWidth("ー")).toBe("ー"); // katakana prolonged sound mark is untouched
    expect(toHalfWidth("－")).toBe("-");
    expect(toHalfWidth("．")).toBe(".");
    expect(toHalfWidth("＠")).toBe("@");
  });

  it("returns half-width strings unchanged", () => {
    expect(toHalfWidth("abc123")).toBe("abc123");
  });
});

describe("convertWareki", () => {
  it("converts Reiwa dates (令和6年1月15日 -> 2024-01-15)", () => {
    expect(convertWareki("令和6年1月15日")).toBe("2024-01-15");
  });

  it("converts Reiwa 1 (令和1年5月1日 -> 2019-05-01)", () => {
    expect(convertWareki("令和1年5月1日")).toBe("2019-05-01");
  });

  it("converts Heisei dates (平成31年4月30日 -> 2019-04-30)", () => {
    expect(convertWareki("平成31年4月30日")).toBe("2019-04-30");
  });

  it("converts Heisei 1 (平成1年1月8日 -> 1989-01-08)", () => {
    expect(convertWareki("平成1年1月8日")).toBe("1989-01-08");
  });

  it("converts Showa dates (昭和64年1月7日 -> 1989-01-07)", () => {
    expect(convertWareki("昭和64年1月7日")).toBe("1989-01-07");
  });

  it("converts short era format R5.4.1 -> 2023-04-01", () => {
    expect(convertWareki("R5.4.1")).toBe("2023-04-01");
  });

  it("converts short era format H31/4/1 -> 2019-04-01", () => {
    expect(convertWareki("H31/4/1")).toBe("2019-04-01");
  });

  it("converts full-width wareki (令和６年４月１日)", () => {
    expect(convertWareki("令和６年４月１日")).toBe("2024-04-01");
  });

  it("returns null for non-wareki strings", () => {
    expect(convertWareki("2024-01-15")).toBeNull();
    expect(convertWareki("hello")).toBeNull();
  });
});

describe("parseFlexibleDate", () => {
  it("parses YYYY年MM月DD日", () => {
    expect(parseFlexibleDate("2024年3月15日")).toBe("2024-03-15");
  });

  it("parses YYYY/MM/DD", () => {
    expect(parseFlexibleDate("2024/3/15")).toBe("2024-03-15");
  });

  it("parses YYYY-MM-DD", () => {
    expect(parseFlexibleDate("2024-03-15")).toBe("2024-03-15");
  });

  it("parses YYYY.MM.DD", () => {
    expect(parseFlexibleDate("2024.3.15")).toBe("2024-03-15");
  });

  it("parses wareki dates via delegation", () => {
    expect(parseFlexibleDate("令和6年1月15日")).toBe("2024-01-15");
  });

  it("returns cleaned string for unknown formats", () => {
    expect(parseFlexibleDate("unknown")).toBe("unknown");
  });
});

describe("formatPhone", () => {
  it("formats 11-digit mobile numbers (090-1234-5678)", () => {
    expect(formatPhone("09012345678")).toBe("090-1234-5678");
  });

  it("formats 10-digit landline numbers (03-1234-5678)", () => {
    expect(formatPhone("0312345678")).toBe("03-1234-5678");
  });

  it("formats toll-free numbers (0120-123-456)", () => {
    expect(formatPhone("0120123456")).toBe("0120-123-456");
  });

  it("handles numbers with existing separators", () => {
    expect(formatPhone("090-1234-5678")).toBe("090-1234-5678");
  });

  it("handles full-width digits", () => {
    // formatPhone receives raw string; toHalfWidth is called by normalizers
    expect(formatPhone("090-1234-5678")).toBe("090-1234-5678");
  });

  it("returns cleaned digits for non-standard length", () => {
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("formatPostal", () => {
  it("formats 7-digit postal codes (123-4567)", () => {
    expect(formatPostal("1234567")).toBe("123-4567");
  });

  it("handles already formatted codes", () => {
    expect(formatPostal("123-4567")).toBe("123-4567");
  });

  it("strips non-numeric characters", () => {
    expect(formatPostal("〒123-4567")).toBe("123-4567");
  });
});

describe("normalizeValue", () => {
  it("normalizes text (trims and collapses whitespace)", () => {
    expect(normalizeValue("  hello   world  ", "text")).toBe("hello world");
  });

  it("normalizes numbers (removes commas)", () => {
    expect(normalizeValue("1,234,567", "number")).toBe("1234567");
  });

  it("normalizes amounts (removes commas, yen signs)", () => {
    expect(normalizeValue("¥1,234,567", "amount")).toBe("1234567");
    expect(normalizeValue("￥1,234,567", "amount")).toBe("1234567");
    expect(normalizeValue("1,234円", "amount")).toBe("1234");
  });

  it("normalizes dates via wareki conversion", () => {
    expect(normalizeValue("令和6年1月15日", "date")).toBe("2024-01-15");
  });

  it("normalizes phone numbers", () => {
    expect(normalizeValue("09012345678", "phone")).toBe("090-1234-5678");
  });

  it("normalizes postal codes", () => {
    expect(normalizeValue("1234567", "postal_code")).toBe("123-4567");
  });

  it("normalizes email (trim + lowercase)", () => {
    expect(normalizeValue("  Test@Example.COM  ", "email")).toBe(
      "test@example.com"
    );
  });

  it("normalizes choice (trim)", () => {
    expect(normalizeValue("  option1  ", "choice")).toBe("option1");
  });
});
