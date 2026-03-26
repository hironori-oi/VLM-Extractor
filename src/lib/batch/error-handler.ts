/**
 * Batch processing error handler.
 * Classifies errors and determines retry eligibility.
 */

export type BatchErrorCategory =
  | "timeout"
  | "rate_limit"
  | "invalid_pdf"
  | "storage_error"
  | "ai_error"
  | "unknown";

export interface ClassifiedError {
  category: BatchErrorCategory;
  message: string;
  retryable: boolean;
  originalError: unknown;
}

/**
 * Classify an error into a batch error category and determine retry eligibility.
 */
export function classifyBatchError(error: unknown): ClassifiedError {
  const message =
    error instanceof Error ? error.message : String(error ?? "Unknown error");

  // Check for timeout errors
  if (isTimeoutError(error)) {
    return {
      category: "timeout",
      message: `Timeout: ${message}`,
      retryable: true,
      originalError: error,
    };
  }

  // Check for rate limit errors (429)
  if (isRateLimitError(error)) {
    return {
      category: "rate_limit",
      message: `Rate limited: ${message}`,
      retryable: true,
      originalError: error,
    };
  }

  // Check for invalid PDF errors
  if (isInvalidPdfError(error)) {
    return {
      category: "invalid_pdf",
      message: `Invalid PDF: ${message}`,
      retryable: false,
      originalError: error,
    };
  }

  // Check for storage errors
  if (isStorageError(error)) {
    return {
      category: "storage_error",
      message: `Storage error: ${message}`,
      retryable: true,
      originalError: error,
    };
  }

  // Check for AI model errors (non-retryable)
  if (isAiConfigError(error)) {
    return {
      category: "ai_error",
      message: `AI error: ${message}`,
      retryable: false,
      originalError: error,
    };
  }

  // Default: unknown error, retryable once
  return {
    category: "unknown",
    message,
    retryable: true,
    originalError: error,
  };
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("etimedout") ||
    msg.includes("aborted")
  );
}

function isRateLimitError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  const statusCode = getStatusCode(error);
  return statusCode === 429 || msg.includes("429") || msg.includes("rate limit");
}

function isInvalidPdfError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("invalid pdf") ||
    msg.includes("corrupt") ||
    msg.includes("not a pdf") ||
    msg.includes("password protected") ||
    msg.includes("encrypted pdf")
  );
}

function isStorageError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("storage") ||
    msg.includes("download") ||
    msg.includes("econnreset") ||
    msg.includes("econnrefused")
  );
}

function isAiConfigError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  const statusCode = getStatusCode(error);
  return (
    statusCode === 401 ||
    statusCode === 403 ||
    msg.includes("invalid api key") ||
    msg.includes("authentication") ||
    msg.includes("unauthorized")
  );
}

function getStatusCode(error: unknown): number | undefined {
  if (error && typeof error === "object") {
    if ("status" in error && typeof (error as Record<string, unknown>).status === "number") {
      return (error as Record<string, unknown>).status as number;
    }
    if ("statusCode" in error && typeof (error as Record<string, unknown>).statusCode === "number") {
      return (error as Record<string, unknown>).statusCode as number;
    }
  }
  return undefined;
}
