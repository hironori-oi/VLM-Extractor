import { describe, it, expect } from "vitest";
import { validateField } from "@/lib/extraction/validator";

describe("validateField", () => {
  describe("null / empty handling", () => {
    it("passes validation for null values", () => {
      const result = validateField(null, "text");
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("passes validation for empty strings", () => {
      const result = validateField("", "number");
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("date validation", () => {
    it("accepts valid ISO date (YYYY-MM-DD)", () => {
      const result = validateField("2024-01-15", "date");
      expect(result.isValid).toBe(true);
    });

    it("rejects invalid date format", () => {
      const result = validateField("2024/01/15", "date");
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid date format");
    });

    it("rejects invalid date values", () => {
      const result = validateField("2024-13-45", "date");
      expect(result.isValid).toBe(false);
    });
  });

  describe("number validation", () => {
    it("accepts valid numbers", () => {
      expect(validateField("123", "number").isValid).toBe(true);
      expect(validateField("123.45", "number").isValid).toBe(true);
      expect(validateField("-100", "number").isValid).toBe(true);
    });

    it("rejects non-numeric values", () => {
      const result = validateField("abc", "number");
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid number");
    });
  });

  describe("amount validation", () => {
    it("accepts valid amounts", () => {
      expect(validateField("1234567", "amount").isValid).toBe(true);
      expect(validateField("0.5", "amount").isValid).toBe(true);
    });

    it("rejects non-numeric amounts", () => {
      const result = validateField("invalid", "amount");
      expect(result.isValid).toBe(false);
    });
  });

  describe("phone validation", () => {
    it("accepts valid phone formats", () => {
      expect(validateField("090-1234-5678", "phone").isValid).toBe(true);
      expect(validateField("03-1234-5678", "phone").isValid).toBe(true);
      expect(validateField("0120-123-456", "phone").isValid).toBe(true);
    });

    it("rejects invalid phone formats", () => {
      const result = validateField("12345", "phone");
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid phone format");
    });
  });

  describe("postal_code validation", () => {
    it("accepts valid postal code format (XXX-XXXX)", () => {
      expect(validateField("123-4567", "postal_code").isValid).toBe(true);
    });

    it("rejects invalid postal code formats", () => {
      const result = validateField("1234567", "postal_code");
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid postal code format");
    });
  });

  describe("email validation", () => {
    it("accepts valid emails", () => {
      expect(validateField("test@example.com", "email").isValid).toBe(true);
      expect(validateField("user+tag@domain.co.jp", "email").isValid).toBe(
        true
      );
    });

    it("rejects invalid emails", () => {
      expect(validateField("not-an-email", "email").isValid).toBe(false);
      expect(validateField("@domain.com", "email").isValid).toBe(false);
    });
  });

  describe("choice validation", () => {
    it("accepts valid choices", () => {
      const result = validateField("option1", "choice", {
        choices: ["option1", "option2", "option3"],
      });
      expect(result.isValid).toBe(true);
    });

    it("rejects invalid choices", () => {
      const result = validateField("invalid", "choice", {
        choices: ["option1", "option2"],
      });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid choice");
    });

    it("passes without choices constraint", () => {
      const result = validateField("anything", "choice");
      expect(result.isValid).toBe(true);
    });
  });

  describe("text validation", () => {
    it("always passes basic text validation", () => {
      expect(validateField("any text", "text").isValid).toBe(true);
    });
  });

  describe("pattern matching (custom rules)", () => {
    it("validates against regex pattern", () => {
      const result = validateField("ABC-123", "text", {
        pattern: "^[A-Z]+-\\d+$",
      });
      expect(result.isValid).toBe(true);
    });

    it("rejects values not matching pattern", () => {
      const result = validateField("abc-123", "text", {
        pattern: "^[A-Z]+-\\d+$",
      });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("does not match pattern");
    });

    it("handles invalid regex patterns gracefully", () => {
      const result = validateField("test", "text", {
        pattern: "[invalid",
      });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("Invalid validation pattern");
    });
  });

  describe("min/max length rules", () => {
    it("validates min_length", () => {
      const result = validateField("ab", "text", { min_length: 3 });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("too short");
    });

    it("validates max_length", () => {
      const result = validateField("abcdefghijk", "text", { max_length: 5 });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("too long");
    });

    it("passes when within length bounds", () => {
      const result = validateField("abc", "text", {
        min_length: 2,
        max_length: 5,
      });
      expect(result.isValid).toBe(true);
    });
  });

  describe("numeric range rules (min/max)", () => {
    it("validates minimum value", () => {
      const result = validateField("5", "number", { min: 10 });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("below minimum");
    });

    it("validates maximum value", () => {
      const result = validateField("200", "number", { max: 100 });
      expect(result.isValid).toBe(false);
      expect(result.errors[0]).toContain("above maximum");
    });

    it("passes when within range", () => {
      const result = validateField("50", "number", { min: 0, max: 100 });
      expect(result.isValid).toBe(true);
    });

    it("applies range check to amount type", () => {
      const result = validateField("5000", "amount", {
        min: 0,
        max: 1000,
      });
      expect(result.isValid).toBe(false);
    });

    it("skips range check for non-numeric values", () => {
      // If value is NaN, the type validation already fails
      const result = validateField("abc", "number", { min: 0, max: 100 });
      expect(result.isValid).toBe(false);
      // Should have the "Invalid number" error but not range errors
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain("Invalid number");
    });
  });
});
