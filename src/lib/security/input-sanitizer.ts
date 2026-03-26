/**
 * Input sanitization utilities for XSS prevention and general input cleaning.
 * This is an additional defense layer on top of Supabase RLS and Zod validation.
 */

const HTML_ENTITY_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
  "/": "&#x2F;",
  "`": "&#96;",
};

/**
 * Escape HTML special characters to prevent XSS when rendering user input.
 */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"'`/]/g, (char) => HTML_ENTITY_MAP[char] || char);
}

/**
 * Strip all HTML tags from a string.
 */
export function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]*>/g, "");
}

/**
 * Remove potentially dangerous patterns from input strings.
 * Targets: script injection, event handlers, data URIs, javascript: URIs.
 */
export function sanitizeInput(input: string): string {
  let sanitized = input;

  // Remove script tags and their content
  sanitized = sanitized.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ""
  );

  // Remove on* event handlers (onclick, onerror, onload, etc.)
  sanitized = sanitized.replace(/\bon\w+\s*=\s*["'][^"']*["']/gi, "");
  sanitized = sanitized.replace(/\bon\w+\s*=\s*[^\s>]+/gi, "");

  // Remove javascript: URIs
  sanitized = sanitized.replace(/javascript\s*:/gi, "");

  // Remove data: URIs (potential XSS vector)
  sanitized = sanitized.replace(/data\s*:\s*text\/html/gi, "");

  // Remove vbscript: URIs
  sanitized = sanitized.replace(/vbscript\s*:/gi, "");

  // Remove expression() CSS (IE-specific XSS vector)
  sanitized = sanitized.replace(/expression\s*\(/gi, "");

  return sanitized;
}

/**
 * Sanitize an object's string values recursively.
 * Useful for sanitizing request bodies before processing.
 */
export function sanitizeObject<T>(obj: T): T {
  if (typeof obj === "string") {
    return sanitizeInput(obj) as unknown as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item)) as unknown as T;
  }

  if (obj !== null && typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = sanitizeObject(value);
    }
    return result as T;
  }

  return obj;
}

/**
 * Validate that a string does not contain SQL injection patterns.
 * Note: This is a defense-in-depth measure; Supabase uses parameterized queries.
 */
export function containsSqlInjection(input: string): boolean {
  const patterns = [
    // Common SQL injection patterns
    /('\s*OR\s+'?\d+'?\s*=\s*'?\d+'?)/i,
    /('\s*OR\s+'[^']*'\s*=\s*'[^']*')/i,
    /(;\s*DROP\s+TABLE)/i,
    /(;\s*DELETE\s+FROM)/i,
    /(;\s*INSERT\s+INTO)/i,
    /(;\s*UPDATE\s+\w+\s+SET)/i,
    /(UNION\s+SELECT)/i,
    /(UNION\s+ALL\s+SELECT)/i,
    /(-{2})/,  // SQL comment
    /(\/\*.*\*\/)/,  // Block comment
  ];

  return patterns.some((pattern) => pattern.test(input));
}

/**
 * Sanitize a filename for safe storage (prevent path traversal).
 */
export function sanitizeFilename(filename: string): string {
  // Remove path traversal sequences
  let safe = filename.replace(/\.\./g, "");
  // Remove directory separators
  safe = safe.replace(/[/\\]/g, "");
  // Remove null bytes
  safe = safe.replace(/\0/g, "");
  // Keep only safe characters (alphanumeric, dash, underscore, dot, Japanese chars)
  safe = safe.replace(/[^a-zA-Z0-9\-_.\u3000-\u9FFF\uF900-\uFAFF]/g, "_");
  // Limit length
  return safe.slice(0, 255);
}
