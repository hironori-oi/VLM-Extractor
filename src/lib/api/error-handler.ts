import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "CONFLICT"
  | "INTERNAL_ERROR"
  | "RATE_LIMIT"
  | "BAD_REQUEST";

interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

/**
 * Structured API error response utility (PRJ-002 lesson: standardize error handling from the start)
 */
export function apiError(
  code: ApiErrorCode,
  message: string,
  status: number,
  details?: unknown
): NextResponse<ApiErrorResponse> {
  // Never leak internal error details to the client
  const safeDetails =
    process.env.NODE_ENV === "development" ? details : undefined;

  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(safeDetails !== undefined && { details: safeDetails }),
      },
    },
    { status }
  );
}

/**
 * Convenience wrappers for common error types
 */
export const errors = {
  badRequest: (message = "Bad request", details?: unknown) =>
    apiError("BAD_REQUEST", message, 400, details),

  unauthorized: (message = "Authentication required") =>
    apiError("UNAUTHORIZED", message, 401),

  forbidden: (message = "Access denied") =>
    apiError("FORBIDDEN", message, 403),

  notFound: (message = "Resource not found") =>
    apiError("NOT_FOUND", message, 404),

  conflict: (message = "Resource already exists", details?: unknown) =>
    apiError("CONFLICT", message, 409, details),

  validationError: (message = "Validation failed", details?: unknown) =>
    apiError("VALIDATION_ERROR", message, 422, details),

  rateLimited: (message = "Too many requests") =>
    apiError("RATE_LIMIT", message, 429),

  internal: (message = "Internal server error", details?: unknown) => {
    // Log the actual error server-side
    if (details) {
      console.error("[API Error]", message, details);
    }
    return apiError("INTERNAL_ERROR", message, 500, details);
  },
};

/**
 * Wrap an async route handler with consistent error handling
 */
export function withErrorHandler(
  handler: (request: Request) => Promise<NextResponse>
) {
  return async (request: Request) => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof Error) {
        return errors.internal("An unexpected error occurred", error.message);
      }
      return errors.internal("An unexpected error occurred");
    }
  };
}
