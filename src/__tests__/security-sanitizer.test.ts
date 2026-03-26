import { describe, it, expect } from "vitest";
import {
  escapeHtml,
  stripHtmlTags,
  sanitizeInput,
  sanitizeObject,
  containsSqlInjection,
  sanitizeFilename,
} from "@/lib/security/input-sanitizer";

describe("escapeHtml", () => {
  it("escapes angle brackets", () => {
    expect(escapeHtml("<script>alert('xss')</script>")).toBe(
      "&lt;script&gt;alert(&#x27;xss&#x27;)&lt;&#x2F;script&gt;"
    );
  });

  it("escapes ampersands", () => {
    expect(escapeHtml("foo & bar")).toBe("foo &amp; bar");
  });

  it("escapes double quotes", () => {
    expect(escapeHtml('"hello"')).toBe("&quot;hello&quot;");
  });

  it("escapes backticks", () => {
    expect(escapeHtml("`code`")).toBe("&#96;code&#96;");
  });

  it("does not modify safe strings", () => {
    expect(escapeHtml("Hello World 123")).toBe("Hello World 123");
  });

  it("handles empty string", () => {
    expect(escapeHtml("")).toBe("");
  });

  it("handles Japanese text without modification", () => {
    expect(escapeHtml("請求書テスト")).toBe("請求書テスト");
  });
});

describe("stripHtmlTags", () => {
  it("removes simple HTML tags", () => {
    expect(stripHtmlTags("<b>bold</b>")).toBe("bold");
  });

  it("removes tags with attributes", () => {
    expect(stripHtmlTags('<a href="https://evil.com">click</a>')).toBe("click");
  });

  it("removes self-closing tags", () => {
    expect(stripHtmlTags("line<br/>break")).toBe("linebreak");
  });

  it("handles nested tags", () => {
    expect(stripHtmlTags("<div><p>text</p></div>")).toBe("text");
  });

  it("leaves plain text unchanged", () => {
    expect(stripHtmlTags("plain text")).toBe("plain text");
  });
});

describe("sanitizeInput", () => {
  it("removes script tags with content", () => {
    const input = 'before<script>alert("xss")</script>after';
    expect(sanitizeInput(input)).toBe("beforeafter");
  });

  it("removes onclick handlers (double quotes)", () => {
    const input = '<div onclick="alert(1)">text</div>';
    const result = sanitizeInput(input);
    expect(result).not.toContain("onclick");
    expect(result).not.toContain("alert");
  });

  it("removes onerror handlers", () => {
    const input = '<img onerror="alert(1)" src="x">';
    const result = sanitizeInput(input);
    expect(result).not.toContain("onerror");
  });

  it("removes javascript: URIs", () => {
    const input = '<a href="javascript:alert(1)">link</a>';
    const result = sanitizeInput(input);
    expect(result).not.toContain("javascript:");
  });

  it("removes data:text/html URIs", () => {
    const input = '<a href="data:text/html,<script>alert(1)</script>">x</a>';
    const result = sanitizeInput(input);
    expect(result).not.toContain("data:text/html");
  });

  it("removes vbscript: URIs", () => {
    const input = '<a href="vbscript:alert(1)">x</a>';
    const result = sanitizeInput(input);
    expect(result).not.toContain("vbscript:");
  });

  it("removes CSS expression()", () => {
    const input = "background: expression(alert(1))";
    const result = sanitizeInput(input);
    expect(result).not.toContain("expression(");
  });

  it("handles case-insensitive patterns", () => {
    const input = '<SCRIPT>alert(1)</SCRIPT>';
    expect(sanitizeInput(input)).not.toContain("SCRIPT");
  });

  it("preserves safe content", () => {
    const input = "This is a normal business document #123";
    expect(sanitizeInput(input)).toBe(input);
  });

  it("preserves Japanese content", () => {
    const input = "請求書番号: INV-2024-001 金額: 100,000円";
    expect(sanitizeInput(input)).toBe(input);
  });
});

describe("sanitizeObject", () => {
  it("sanitizes string values in objects", () => {
    const obj = { name: '<script>alert("xss")</script>Test' };
    const result = sanitizeObject(obj);
    expect(result.name).not.toContain("<script>");
    expect(result.name).toContain("Test");
  });

  it("sanitizes nested objects", () => {
    const obj = {
      level1: {
        level2: { value: '<img onerror="alert(1)">' },
      },
    };
    const result = sanitizeObject(obj);
    expect(result.level1.level2.value).not.toContain("onerror");
  });

  it("sanitizes arrays", () => {
    const arr = ["safe", '<script>alert(1)</script>'];
    const result = sanitizeObject(arr);
    expect(result[0]).toBe("safe");
    expect(result[1]).not.toContain("<script>");
  });

  it("passes through non-string primitives", () => {
    const obj = { num: 42, bool: true, nil: null };
    const result = sanitizeObject(obj);
    expect(result).toEqual({ num: 42, bool: true, nil: null });
  });
});

describe("containsSqlInjection", () => {
  it("detects OR-based injection", () => {
    expect(containsSqlInjection("' OR '1'='1'")).toBe(true);
  });

  it("detects DROP TABLE", () => {
    expect(containsSqlInjection("; DROP TABLE users")).toBe(true);
  });

  it("detects UNION SELECT", () => {
    expect(containsSqlInjection("1 UNION SELECT * FROM users")).toBe(true);
  });

  it("detects SQL comments", () => {
    expect(containsSqlInjection("admin'--")).toBe(true);
  });

  it("detects block comments", () => {
    expect(containsSqlInjection("admin/* comment */")).toBe(true);
  });

  it("detects DELETE FROM", () => {
    expect(containsSqlInjection("; DELETE FROM users")).toBe(true);
  });

  it("detects INSERT INTO", () => {
    expect(containsSqlInjection("; INSERT INTO users")).toBe(true);
  });

  it("detects UPDATE SET", () => {
    expect(containsSqlInjection("; UPDATE users SET role")).toBe(true);
  });

  it("returns false for normal input", () => {
    expect(containsSqlInjection("John O'Brien")).toBe(false);
  });

  it("returns false for Japanese text", () => {
    expect(containsSqlInjection("株式会社テスト 請求書")).toBe(false);
  });

  it("returns false for numbers and dates", () => {
    expect(containsSqlInjection("2024-01-15 100000")).toBe(false);
  });
});

describe("sanitizeFilename", () => {
  it("removes path traversal sequences", () => {
    expect(sanitizeFilename("../../etc/passwd")).not.toContain("..");
    expect(sanitizeFilename("../../etc/passwd")).not.toContain("/");
  });

  it("removes directory separators", () => {
    const result = sanitizeFilename("path/to\\file.pdf");
    expect(result).not.toContain("/");
    expect(result).not.toContain("\\");
  });

  it("removes null bytes", () => {
    expect(sanitizeFilename("file\0.pdf")).toBe("file.pdf");
  });

  it("preserves safe filenames", () => {
    expect(sanitizeFilename("document_2024-01-15.pdf")).toBe(
      "document_2024-01-15.pdf"
    );
  });

  it("preserves Japanese characters", () => {
    const result = sanitizeFilename("請求書.pdf");
    expect(result).toContain("請求書");
    expect(result).toContain(".pdf");
  });

  it("truncates to 255 characters", () => {
    const long = "a".repeat(300) + ".pdf";
    expect(sanitizeFilename(long).length).toBeLessThanOrEqual(255);
  });

  it("replaces special characters with underscores", () => {
    const result = sanitizeFilename("file name (copy).pdf");
    expect(result).not.toContain(" ");
    expect(result).not.toContain("(");
    expect(result).not.toContain(")");
  });
});
